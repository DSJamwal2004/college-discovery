import { describe, it, expect } from "vitest";
import { rankCandidates, scoreCandidate, annualCost, type Candidate, type CandidateProgram } from "@/server/domain/recommend";

const prog = (o: Partial<CandidateProgram>): CandidateProgram => ({
  id: "p", name: "Computer Science and Engineering", degree: "B.Tech", level: "UNDERGRADUATE", stream: "ENGINEERING",
  specialization: "computer science", durationYears: 4, totalFee: 800000, annualFee: null, feeAcademicYear: null, feeStatus: "UNVERIFIED", ...o,
});
const college = (o: Partial<Candidate>): Candidate => ({
  id: "c", slug: "c", name: "College", shortName: null, city: "Pune", state: "Maharashtra", type: "PRIVATE", website: null,
  programs: [prog({})], nirf: null, ...o,
});

describe("annualCost", () => {
  it("prefers stated annual fee and marks derived values as estimated", () => {
    expect(annualCost({ annualFee: 150000, totalFee: 800000, durationYears: 4 })).toEqual({ value: 150000, estimated: false });
    expect(annualCost({ annualFee: null, totalFee: 800000, durationYears: 4 })).toEqual({ value: 200000, estimated: true });
    expect(annualCost({ annualFee: null, totalFee: null, durationYears: 4 })).toBeNull();
  });
});

describe("scoreCandidate", () => {
  it("excludes colleges without a matching programme", () => {
    expect(scoreCandidate(college({}), { streams: ["MANAGEMENT"] })).toBeNull();
  });

  it("explains matches, trade-offs and what to verify", () => {
    const r = scoreCandidate(college({}), { interests: ["computer science"], maxAnnualBudget: 150000, states: ["Karnataka"] })!;
    expect(r.reasons.join(" ")).toMatch(/Computer Science/);
    expect(r.tradeoffs.join(" ")).toMatch(/over your budget/);
    expect(r.tradeoffs.join(" ")).toMatch(/Outside your preferred locations/);
    expect(r.verify.join(" ")).toMatch(/unverified/);
  });

  it("reports unknown fees instead of guessing", () => {
    const r = scoreCandidate(college({ programs: [prog({ totalFee: null })] }), { maxAnnualBudget: 300000 })!;
    expect(r.factors.find((f) => f.key === "budget")!.score).toBeNull();
    expect(r.unknowns.join(" ")).toMatch(/not on file/);
    expect(r.coverage).toBeLessThan(1);
  });

  it("only counts NIRF when a verified rank exists", () => {
    const ranked = scoreCandidate(college({ nirf: { rank: 5, rankBand: null, category: "Engineering", year: 2025 } }), {})!;
    const unranked = scoreCandidate(college({}), {})!;
    expect(ranked.factors.find((f) => f.key === "ranking")!.score).toBeGreaterThan(0.9);
    expect(unranked.factors.find((f) => f.key === "ranking")!.score).toBeNull();
  });
});

describe("rankCandidates", () => {
  it("orders by weighted score and respects user weights", () => {
    const cheapFar = college({ id: "a", slug: "a", name: "A", state: "Kerala", programs: [prog({ totalFee: 400000 })] });
    const dearNear = college({ id: "b", slug: "b", name: "B", state: "Maharashtra", programs: [prog({ totalFee: 2000000 })] });
    const prefs = { maxAnnualBudget: 200000, states: ["Maharashtra"] };
    const budgetFirst = rankCandidates([cheapFar, dearNear], { ...prefs, weights: { budget: 5, location: 1 } });
    const locationFirst = rankCandidates([cheapFar, dearNear], { ...prefs, weights: { budget: 1, location: 5 } });
    expect(budgetFirst[0].college.slug).toBe("a");
    expect(locationFirst[0].college.slug).toBe("b");
  });
});
