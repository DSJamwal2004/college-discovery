"use client";

import { useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { evaluateEligibility, type RuleInput, type StudentAcademics, type CheckOutcome, type OverallOutcome } from "@/server/domain/eligibility";
import { Field, Notice, StatusBadge, SourceLink } from "@/components/ui";
import { api } from "@/lib/api-client";
import { cn } from "@/lib/format";

export interface ProgramRules {
  id: string;
  label: string;
  rules: RuleInput[];
}

const OUTCOME_STYLE: Record<CheckOutcome, { mark: string; cls: string; label: string }> = {
  SATISFIED: { mark: "✓", cls: "text-pine-700", label: "Meets" },
  NOT_SATISFIED: { mark: "✕", cls: "text-brick-600", label: "Does not meet" },
  UNKNOWN: { mark: "?", cls: "text-ink-3", label: "Need your details" },
  AWAITING_VERIFICATION: { mark: "~", cls: "text-ochre-600", label: "Requirement unverified" },
};
const OVERALL_TONE: Record<OverallOutcome, "good" | "warn" | "bad" | "plain"> = {
  MEETS: "good",
  UNCONFIRMED: "warn",
  NEEDS_INFO: "plain",
  MAY_NOT_MEET: "warn",
  NOT_MET: "bad",
  NO_DATA: "plain",
};

export function EligibilityChecker({ programs, exams }: { programs: ProgramRules[]; exams: { slug: string; shortName: string }[] }) {
  const { status } = useSession();
  const [programId, setProgramId] = useState(programs[0]?.id ?? "");
  const [a, setA] = useState<{ c12: string; subjects: string; grad: string; exam: string; pct: string; rank: string }>({ c12: "", subjects: "", grad: "", exam: "", pct: "", rank: "" });
  const [fromProfile, setFromProfile] = useState(false);

  useEffect(() => {
    if (status !== "authenticated") return;
    api<{ class12Percent: number | null; class12Subjects: string[]; graduationPercent: number | null; examScores: { exam: string; percentile?: number; rank?: number }[] | null } | null>("/api/me/profile")
      .then(({ data }) => {
        if (!data) return;
        const e = data.examScores?.[0];
        setA({
          c12: data.class12Percent?.toString() ?? "",
          subjects: data.class12Subjects.join(", "),
          grad: data.graduationPercent?.toString() ?? "",
          exam: e?.exam ?? "",
          pct: e?.percentile?.toString() ?? "",
          rank: e?.rank?.toString() ?? "",
        });
        setFromProfile(true);
      })
      .catch(() => {});
  }, [status]);

  const program = programs.find((p) => p.id === programId);
  const result = useMemo(() => {
    if (!program) return null;
    const num = (s: string) => (s.trim() === "" || isNaN(Number(s)) ? null : Number(s));
    const student: StudentAcademics = {
      class12Percent: num(a.c12),
      class12Subjects: a.subjects.split(/[,;]/).map((s) => s.trim()).filter(Boolean),
      graduationPercent: num(a.grad),
      exams: a.exam ? [{ exam: a.exam, percentile: num(a.pct), rank: num(a.rank) }] : [],
    };
    return evaluateEligibility(program.rules, student);
  }, [program, a]);

  if (!programs.length) return null;
  const set = (k: keyof typeof a) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setA({ ...a, [k]: e.target.value });

  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
      <div className="space-y-3">
        <Field label="Programme" htmlFor="elig-prog">
          <select id="elig-prog" className="input" value={programId} onChange={(e) => setProgramId(e.target.value)}>
            {programs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Class 12 %" htmlFor="elig-c12">
            <input id="elig-c12" className="input" inputMode="decimal" value={a.c12} onChange={set("c12")} placeholder="e.g. 82" />
          </Field>
          <Field label="Graduation %" htmlFor="elig-grad">
            <input id="elig-grad" className="input" inputMode="decimal" value={a.grad} onChange={set("grad")} placeholder="PG only" />
          </Field>
        </div>
        <Field label="Class 12 subjects" hint="Comma separated, e.g. Physics, Chemistry, Mathematics" htmlFor="elig-sub">
          <input id="elig-sub" className="input" value={a.subjects} onChange={set("subjects")} />
        </Field>
        <div className="grid grid-cols-[1.2fr_1fr_1fr] gap-3">
          <Field label="Exam" htmlFor="elig-exam">
            <select id="elig-exam" className="input" value={a.exam} onChange={set("exam")}>
              <option value="">None</option>
              {exams.map((e) => (
                <option key={e.slug} value={e.slug}>
                  {e.shortName}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Percentile" htmlFor="elig-pct">
            <input id="elig-pct" className="input" inputMode="decimal" value={a.pct} onChange={set("pct")} disabled={!a.exam} />
          </Field>
          <Field label="Rank" htmlFor="elig-rank">
            <input id="elig-rank" className="input" inputMode="numeric" value={a.rank} onChange={set("rank")} disabled={!a.exam} />
          </Field>
        </div>
        <p className="text-xs text-ink-4">
          {fromProfile ? "Filled from your profile. Changes here are not saved." : status === "authenticated" ? null : (
            <>
              Nothing you type here is stored. <Link className="link" href="/login">Sign in</Link> to keep your scores in a profile.
            </>
          )}
        </p>
      </div>

      {result ? (
        <div aria-live="polite">
          <Notice tone={OVERALL_TONE[result.overall]}>{result.summary}</Notice>
          {result.checks.length ? (
            <ul className="mt-3 divide-y divide-line rounded-md border border-line bg-white/50">
              {result.checks.map((c, i) => {
                const st = OUTCOME_STYLE[c.outcome];
                const rule = program?.rules.find((r) => r.id === c.ruleId);
                return (
                  <li key={`${c.ruleId}-${i}`} className="flex gap-3 px-4 py-3 text-sm">
                    <span className={cn("num w-4 text-base font-semibold", st.cls)} aria-label={st.label}>
                      {st.mark}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{c.requirement}</p>
                      <p className="text-ink-3">{c.detail}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <StatusBadge status={rule?.status ?? "UNVERIFIED"} verifiedAt={rule?.verifiedAt} />
                        {c.academicYear ? <span className="text-xs text-ink-4">for {c.academicYear}</span> : null}
                        <SourceLink source={rule?.source} />
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : null}
          <p className="mt-3 text-xs text-ink-4">
            Eligibility is not admission. Seats are allotted by rank, merit lists and reservation rules that AdmitIQ does not model. AdmitIQ does not estimate admission chances.
          </p>
        </div>
      ) : null}
    </div>
  );
}
