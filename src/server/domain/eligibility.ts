// Rule-based eligibility evaluation. Pure: no database, no AI.
//
// Principles
//  * A requirement can only be "satisfied" when it is VERIFIED and the student supplied the data.
//  * Unverified requirements are evaluated but reported as AWAITING_VERIFICATION.
//  * Missing student data is UNKNOWN, never assumed.
//  * The output describes requirements on file. It is not an admission decision.

import { normalizeSubject } from "@/lib/taxonomy";
import { effectiveStatus, type Status } from "@/lib/provenance";

export type CheckOutcome = "SATISFIED" | "NOT_SATISFIED" | "UNKNOWN" | "AWAITING_VERIFICATION";

export type OverallOutcome =
  | "MEETS" // every requirement verified and satisfied
  | "UNCONFIRMED" // satisfied as far as known, but some requirements are unverified
  | "NEEDS_INFO" // student data missing for at least one requirement
  | "MAY_NOT_MEET" // fails an unverified requirement
  | "NOT_MET" // fails a verified requirement
  | "NO_DATA"; // no structured requirements on file

export interface ExamResult {
  exam: string; // exam slug
  percentile?: number | null;
  rank?: number | null;
  score?: number | null;
}

export interface StudentAcademics {
  class12Percent?: number | null;
  class12Subjects?: string[] | null;
  graduationPercent?: number | null;
  exams?: ExamResult[] | null;
}

export interface RuleInput {
  id: string;
  qualification: "CLASS_12" | "GRADUATION";
  minPercent?: number | null;
  requiredSubjects?: string[] | null;
  exam?: { slug: string; shortName: string } | null;
  minExamPercentile?: number | null;
  maxExamRank?: number | null;
  notes?: string | null;
  academicYear?: string | null;
  status: Status;
  verifiedAt?: Date | string | null;
  source?: { name: string; url: string } | null;
}

export interface Check {
  ruleId: string;
  requirement: string;
  outcome: CheckOutcome;
  detail: string;
  verified: boolean;
  /** Result of the comparison itself, before verification gating */
  comparison?: "pass" | "fail";
  academicYear?: string | null;
  notes?: string | null;
  source?: { name: string; url: string } | null;
}

export interface EligibilityResult {
  overall: OverallOutcome;
  summary: string;
  checks: Check[];
}

const QUAL_LABEL = { CLASS_12: "Class 12", GRADUATION: "Bachelor's degree" } as const;

function pct(n: number) {
  return `${Number.isInteger(n) ? n : n.toFixed(1)}%`;
}

export function evaluateEligibility(rules: RuleInput[], student: StudentAcademics, now = new Date()): EligibilityResult {
  if (rules.length === 0) {
    return {
      overall: "NO_DATA",
      summary: "No structured eligibility requirements are on file for this programme. Check the official admission page.",
      checks: [],
    };
  }

  const checks: Check[] = [];
  for (const rule of rules) {
    const eff = effectiveStatus(rule, now);
    const verified = eff === "VERIFIED";
    const base = {
      ruleId: rule.id,
      verified,
      academicYear: rule.academicYear,
      notes: rule.notes,
      source: rule.source ?? null,
    };
    // An unverified requirement never yields SATISFIED / NOT_SATISFIED.
    const gate = (outcome: CheckOutcome): CheckOutcome =>
      verified || outcome === "UNKNOWN" ? outcome : "AWAITING_VERIFICATION";

    // 1. Minimum marks in the qualifying examination
    if (rule.minPercent != null) {
      const have = rule.qualification === "CLASS_12" ? student.class12Percent : student.graduationPercent;
      const requirement = `${QUAL_LABEL[rule.qualification]}: at least ${pct(rule.minPercent)}${
        rule.qualification === "CLASS_12" && rule.requiredSubjects?.length ? " aggregate" : ""
      }`;
      if (have == null) {
        checks.push({ ...base, requirement, outcome: "UNKNOWN", detail: `Add your ${QUAL_LABEL[rule.qualification]} percentage to check this.` });
      } else {
        const ok = have >= rule.minPercent;
        const outcome = gate(ok ? "SATISFIED" : "NOT_SATISFIED");
        checks.push({
          ...base,
          requirement,
          outcome,
          comparison: ok ? "pass" : "fail",
          detail:
            (ok ? `Your ${pct(have)} meets ${pct(rule.minPercent)}.` : `Your ${pct(have)} is below ${pct(rule.minPercent)}.`) +
            (outcome === "AWAITING_VERIFICATION" ? " This requirement has not been verified against an official source yet." : ""),
        });
      }
    }

    // 2. Required subjects
    if (rule.requiredSubjects && rule.requiredSubjects.length > 0) {
      const need = rule.requiredSubjects.map(normalizeSubject);
      const requirement = `${QUAL_LABEL[rule.qualification]} subjects: ${need.join(", ")}`;
      const haveList = rule.qualification === "CLASS_12" ? student.class12Subjects : null;
      if (!haveList || haveList.length === 0) {
        checks.push({ ...base, requirement, outcome: "UNKNOWN", detail: "Add your Class 12 subjects to check this." });
      } else {
        const have = new Set(haveList.map(normalizeSubject));
        const missing = need.filter((s) => !have.has(s));
        const outcome = gate(missing.length === 0 ? "SATISFIED" : "NOT_SATISFIED");
        checks.push({
          ...base,
          requirement,
          outcome,
          comparison: missing.length === 0 ? "pass" : "fail",
          detail:
            (missing.length === 0 ? "You have all required subjects." : `Missing: ${missing.join(", ")}.`) +
            (outcome === "AWAITING_VERIFICATION" ? " Not yet verified against an official source." : ""),
        });
      }
    }

    // 3. Entrance examination
    if (rule.exam) {
      const result = student.exams?.find((e) => e.exam === rule.exam!.slug);
      const thresholds: string[] = [];
      if (rule.minExamPercentile != null) thresholds.push(`percentile ≥ ${rule.minExamPercentile}`);
      if (rule.maxExamRank != null) thresholds.push(`rank ≤ ${rule.maxExamRank.toLocaleString("en-IN")}`);
      const requirement = `${rule.exam.shortName}${thresholds.length ? ` (${thresholds.join(", ")})` : " required"}`;
      if (!result) {
        checks.push({ ...base, requirement, outcome: "UNKNOWN", detail: `Requires ${rule.exam.shortName}. Add your result if you have taken it.` });
      } else {
        let outcome: CheckOutcome = "SATISFIED";
        const parts: string[] = [];
        if (rule.minExamPercentile != null) {
          if (result.percentile == null) {
            outcome = "UNKNOWN";
            parts.push("Add your percentile to check the cut-off.");
          } else if (result.percentile < rule.minExamPercentile) {
            outcome = "NOT_SATISFIED";
            parts.push(`Your percentile ${result.percentile} is below ${rule.minExamPercentile}.`);
          } else parts.push(`Your percentile ${result.percentile} meets ${rule.minExamPercentile}.`);
        }
        if (rule.maxExamRank != null && outcome !== "NOT_SATISFIED") {
          if (result.rank == null) {
            outcome = "UNKNOWN";
            parts.push("Add your rank to check the cut-off.");
          } else if (result.rank > rule.maxExamRank) {
            outcome = "NOT_SATISFIED";
            parts.push(`Your rank ${result.rank.toLocaleString("en-IN")} is outside ${rule.maxExamRank.toLocaleString("en-IN")}.`);
          } else parts.push(`Your rank ${result.rank.toLocaleString("en-IN")} is within ${rule.maxExamRank.toLocaleString("en-IN")}.`);
        }
        if (parts.length === 0) parts.push(`You have taken ${rule.exam.shortName}.`);
        const comparison = outcome === "SATISFIED" ? "pass" : outcome === "NOT_SATISFIED" ? "fail" : undefined;
        outcome = gate(outcome);
        if (outcome === "AWAITING_VERIFICATION") parts.push("Not yet verified against an official source.");
        checks.push({ ...base, requirement, outcome, comparison, detail: parts.join(" ") });
      }
    }

    // A rule with only notes (e.g. "admission through counselling") is informational.
    if (rule.minPercent == null && !rule.requiredSubjects?.length && !rule.exam && rule.notes) {
      checks.push({
        ...base,
        requirement: `${QUAL_LABEL[rule.qualification]}: condition`,
        outcome: verified ? "UNKNOWN" : "AWAITING_VERIFICATION",
        detail: rule.notes,
      });
    }
  }

  const has = (o: CheckOutcome, v?: boolean) => checks.some((c) => c.outcome === o && (v === undefined || c.verified === v));
  const unverifiedFail = checks.some((c) => c.outcome === "AWAITING_VERIFICATION" && c.comparison === "fail");

  let overall: OverallOutcome;
  if (has("NOT_SATISFIED", true)) overall = "NOT_MET";
  else if (unverifiedFail) overall = "MAY_NOT_MEET";
  else if (has("UNKNOWN")) overall = "NEEDS_INFO";
  else if (has("AWAITING_VERIFICATION")) overall = "UNCONFIRMED";
  else overall = "MEETS";

  return { overall, summary: OVERALL_COPY[overall], checks };
}

export const OVERALL_COPY: Record<OverallOutcome, string> = {
  MEETS: "You meet every verified requirement on file. This is not an offer of admission: seats are allotted by rank or merit.",
  UNCONFIRMED: "You appear to meet the requirements on file, but some of them have not been verified yet. Confirm on the official site.",
  NEEDS_INFO: "Some requirements cannot be checked until you add more details to your profile.",
  MAY_NOT_MEET: "You may not meet a requirement on file. That requirement is unverified, so confirm it on the official site.",
  NOT_MET: "You do not meet at least one verified requirement on file.",
  NO_DATA: "No structured eligibility requirements are on file for this programme. Check the official admission page.",
};
