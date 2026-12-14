// Explainable recommendation scoring. Pure: works on already-retrieved records.
//
// Each factor yields a score in [0,1] or null (= unknown, excluded from the weighted mean
// and reported). The final match score is the weighted mean of known factors, and the
// share of weight that was actually known is reported as "coverage" so a 90% match built
// on one factor is never presented like a 90% match built on five.

import type { EligibilityResult, OverallOutcome } from "./eligibility";
import { specializationLabel, STREAM_LABELS, type Stream, type Level } from "@/lib/taxonomy";

export type FactorKey = "course" | "budget" | "location" | "eligibility" | "type" | "ranking";

export const FACTOR_LABELS: Record<FactorKey, string> = {
  course: "Course match",
  budget: "Budget fit",
  location: "Location",
  eligibility: "Eligibility",
  type: "Institution type",
  ranking: "NIRF ranking",
};

export const DEFAULT_WEIGHTS: Record<FactorKey, number> = {
  course: 3,
  budget: 3,
  location: 2,
  eligibility: 3,
  type: 1,
  ranking: 1,
};

export interface Preferences {
  streams?: Stream[];
  level?: Level | null;
  interests?: string[]; // specialisation keys
  states?: string[];
  cities?: string[];
  maxAnnualBudget?: number | null;
  collegeTypes?: string[];
  weights?: Partial<Record<FactorKey, number>>;
}

export interface CandidateProgram {
  id: string;
  name: string;
  degree: string;
  level: Level;
  stream: Stream;
  specialization: string | null;
  durationYears: number;
  totalFee: number | null;
  annualFee: number | null;
  feeAcademicYear: string | null;
  feeStatus: string;
  eligibility?: EligibilityResult;
}

export interface Candidate {
  id: string;
  slug: string;
  name: string;
  shortName: string | null;
  city: string;
  state: string;
  type: string;
  website: string | null;
  programs: CandidateProgram[];
  /** Verified NIRF rank in the category relevant to the student's stream, if any */
  nirf?: { rank: number | null; rankBand: string | null; category: string; year: number } | null;
}

export interface FactorResult {
  key: FactorKey;
  label: string;
  weight: number;
  score: number | null;
  note: string;
}

export interface Recommendation {
  college: Omit<Candidate, "programs">;
  programs: CandidateProgram[]; // matching programmes, best first
  score: number; // 0..100
  coverage: number; // 0..1 share of weight with known data
  factors: FactorResult[];
  reasons: string[];
  tradeoffs: string[];
  unknowns: string[];
  verify: string[];
}

export function annualCost(p: Pick<CandidateProgram, "annualFee" | "totalFee" | "durationYears">): { value: number; estimated: boolean } | null {
  if (p.annualFee != null) return { value: p.annualFee, estimated: false };
  if (p.totalFee != null && p.durationYears > 0) return { value: Math.round(p.totalFee / p.durationYears), estimated: true };
  return null;
}

const ELIGIBILITY_SCORE: Record<OverallOutcome, number | null> = {
  MEETS: 1,
  UNCONFIRMED: 0.75,
  NEEDS_INFO: null,
  MAY_NOT_MEET: 0.25,
  NOT_MET: 0,
  NO_DATA: null,
};

function inr(n: number) {
  if (n >= 1e7) return `₹${(n / 1e7).toFixed(2)} Cr`;
  if (n >= 1e5) return `₹${(n / 1e5).toFixed(1)} L`;
  return `₹${n.toLocaleString("en-IN")}`;
}

/** Programmes that pass the hard filters (stream, level). */
export function matchingPrograms(c: Candidate, prefs: Preferences): CandidateProgram[] {
  return c.programs.filter(
    (p) => (!prefs.streams?.length || prefs.streams.includes(p.stream)) && (!prefs.level || p.level === prefs.level),
  );
}

export function scoreCandidate(c: Candidate, prefs: Preferences): Recommendation | null {
  let programs = matchingPrograms(c, prefs);
  if (programs.length === 0) return null;

  const weights = { ...DEFAULT_WEIGHTS, ...(prefs.weights ?? {}) };
  const reasons: string[] = [];
  const tradeoffs: string[] = [];
  const unknowns: string[] = [];
  const verify: string[] = [];

  // Prefer programmes that match the student's interests, then cheaper ones.
  const interests = prefs.interests ?? [];
  const specMatch = (p: CandidateProgram) => (p.specialization && interests.includes(p.specialization) ? 1 : 0);
  programs = [...programs].sort(
    (a, b) => specMatch(b) - specMatch(a) || (annualCost(a)?.value ?? Infinity) - (annualCost(b)?.value ?? Infinity),
  );
  const best = programs[0];

  // Course
  let course: number | null = null;
  let courseNote = "No course interests given";
  if (interests.length) {
    const matched = programs.filter(specMatch);
    if (matched.length) {
      course = 1;
      courseNote = `Offers ${matched.map((p) => `${p.degree} ${p.name}`).slice(0, 2).join(", ")}`;
      reasons.push(courseNote);
    } else {
      course = 0.3;
      courseNote = `Offers ${STREAM_LABELS[best.stream]} programmes, but none in ${interests.map((i) => specializationLabel(i)).join(", ")}`;
      tradeoffs.push(courseNote);
    }
  } else if (prefs.streams?.length) {
    reasons.push(`Offers ${STREAM_LABELS[best.stream]} programmes`);
  }

  // Budget (best-matching programme)
  let budget: number | null = null;
  let budgetNote = "No budget given";
  if (prefs.maxAnnualBudget) {
    const cost = annualCost(best);
    if (!cost) {
      budgetNote = "Fees not on file";
      unknowns.push(`Fees for ${best.degree} ${best.name} are not on file`);
    } else {
      const over = cost.value - prefs.maxAnnualBudget;
      budget = over <= 0 ? 1 : Math.max(0, 1 - over / prefs.maxAnnualBudget);
      const est = cost.estimated ? " (estimated: total fee ÷ duration)" : "";
      budgetNote = `${inr(cost.value)}/year${est}`;
      if (over <= 0) reasons.push(`Tuition about ${inr(cost.value)}/year fits your ${inr(prefs.maxAnnualBudget)} budget${est}`);
      else tradeoffs.push(`Tuition about ${inr(cost.value)}/year is ${inr(over)} over your budget${est}`);
      if (best.feeStatus !== "VERIFIED") verify.push(`Fee for ${best.degree} ${best.name} is unverified${best.feeAcademicYear ? ` (${best.feeAcademicYear})` : " and its academic year is unknown"}`);
    }
  }

  // Location
  let location: number | null = null;
  let locationNote = "No location preference";
  if (prefs.states?.length || prefs.cities?.length) {
    const cityHit = prefs.cities?.some((x) => x.toLowerCase() === c.city.toLowerCase());
    const stateHit = prefs.states?.some((x) => x.toLowerCase() === c.state.toLowerCase());
    location = cityHit || stateHit ? 1 : 0;
    locationNote = `${c.city}, ${c.state}`;
    if (location) reasons.push(`Located in ${cityHit ? c.city : c.state}`);
    else tradeoffs.push(`Outside your preferred locations (${c.city}, ${c.state})`);
  }

  // Eligibility (best outcome among matching programmes)
  let eligibility: number | null = null;
  let eligibilityNote = "Not evaluated";
  const evals = programs.map((p) => p.eligibility).filter(Boolean) as EligibilityResult[];
  if (evals.length) {
    const order: OverallOutcome[] = ["MEETS", "UNCONFIRMED", "NEEDS_INFO", "NO_DATA", "MAY_NOT_MEET", "NOT_MET"];
    const bestEval = evals.sort((a, b) => order.indexOf(a.overall) - order.indexOf(b.overall))[0];
    eligibility = ELIGIBILITY_SCORE[bestEval.overall];
    eligibilityNote = bestEval.summary;
    if (bestEval.overall === "MEETS") reasons.push("Meets the verified requirements on file");
    if (bestEval.overall === "UNCONFIRMED") {
      reasons.push("Appears to meet the requirements on file");
      verify.push("Some eligibility requirements are unverified");
    }
    if (bestEval.overall === "NEEDS_INFO") unknowns.push("Eligibility needs more details in your profile");
    if (bestEval.overall === "NO_DATA") unknowns.push("No structured eligibility requirements on file");
    if (bestEval.overall === "MAY_NOT_MEET") tradeoffs.push("May not meet an (unverified) eligibility requirement");
    if (bestEval.overall === "NOT_MET") tradeoffs.push("Does not meet a verified eligibility requirement");
  }

  // Institution type
  let type: number | null = null;
  let typeNote = "No preference";
  if (prefs.collegeTypes?.length) {
    type = prefs.collegeTypes.includes(c.type) ? 1 : 0;
    typeNote = c.type.toLowerCase();
    if (!type) tradeoffs.push(`Institution type is ${c.type.toLowerCase()}`);
  }

  // Ranking: verified NIRF only. Unranked = unknown, not "bad".
  let ranking: number | null = null;
  let rankingNote = "No verified NIRF rank in this category";
  if (c.nirf?.rank) {
    ranking = Math.max(0, 1 - (c.nirf.rank - 1) / 200);
    rankingNote = `NIRF ${c.nirf.year} ${c.nirf.category}: #${c.nirf.rank}`;
    reasons.push(rankingNote);
  } else if (c.nirf?.rankBand) {
    const lo = Number(c.nirf.rankBand.split("-")[0]);
    ranking = Math.max(0, 1 - (lo - 1) / 200);
    rankingNote = `NIRF ${c.nirf.year} ${c.nirf.category}: band ${c.nirf.rankBand}`;
  }

  const factors: FactorResult[] = (
    [
      ["course", course, courseNote],
      ["budget", budget, budgetNote],
      ["location", location, locationNote],
      ["eligibility", eligibility, eligibilityNote],
      ["type", type, typeNote],
      ["ranking", ranking, rankingNote],
    ] as const
  ).map(([key, score, note]) => ({ key, label: FACTOR_LABELS[key], weight: weights[key] ?? 0, score, note }));

  // Only factors the student cares about (weight > 0) and that apply count towards coverage.
  const relevant = factors.filter((f) => f.weight > 0 && isRelevant(f.key, prefs));
  const totalWeight = relevant.reduce((a, f) => a + f.weight, 0);
  const known = relevant.filter((f) => f.score != null);
  const knownWeight = known.reduce((a, f) => a + f.weight, 0);
  const score = knownWeight > 0 ? (known.reduce((a, f) => a + f.weight * (f.score as number), 0) / knownWeight) * 100 : 0;

  const { programs: _omit, ...college } = c;
  void _omit;
  return {
    college,
    programs,
    score: Math.round(score),
    coverage: totalWeight > 0 ? knownWeight / totalWeight : 0,
    factors,
    reasons,
    tradeoffs,
    unknowns,
    verify,
  };
}

function isRelevant(key: FactorKey, prefs: Preferences): boolean {
  switch (key) {
    case "course":
      return !!prefs.interests?.length;
    case "budget":
      return !!prefs.maxAnnualBudget;
    case "location":
      return !!(prefs.states?.length || prefs.cities?.length);
    case "type":
      return !!prefs.collegeTypes?.length;
    case "eligibility":
    case "ranking":
      return true;
  }
}

export function rankCandidates(candidates: Candidate[], prefs: Preferences): Recommendation[] {
  return candidates
    .map((c) => scoreCandidate(c, prefs))
    .filter((r): r is Recommendation => r !== null)
    .sort((a, b) => b.score - a.score || b.coverage - a.coverage || a.college.name.localeCompare(b.college.name));
}
