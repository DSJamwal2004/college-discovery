import { describe, it, expect } from "vitest";
import { evaluateEligibility, type RuleInput } from "@/server/domain/eligibility";

const now = new Date("2026-12-14");
const verified = { status: "VERIFIED" as const, verifiedAt: "2026-12-14", source: { name: "Official", url: "https://example.org" } };

const pcm: RuleInput = { id: "r1", qualification: "CLASS_12", requiredSubjects: ["Physics", "Chemistry", "Maths"], ...verified };
const pct75Unverified: RuleInput = { id: "r2", qualification: "CLASS_12", minPercent: 75, status: "UNVERIFIED" };
const pct75Verified: RuleInput = { id: "r3", qualification: "CLASS_12", minPercent: 75, ...verified };
const jeeRank: RuleInput = { id: "r4", qualification: "CLASS_12", exam: { slug: "jee-main", shortName: "JEE Main" }, maxExamRank: 250000, ...verified };

describe("evaluateEligibility", () => {
  it("reports NO_DATA when nothing is on file", () => {
    expect(evaluateEligibility([], { class12Percent: 90 }).overall).toBe("NO_DATA");
  });

  it("needs info when the student has not given marks", () => {
    const r = evaluateEligibility([pct75Verified], {}, now);
    expect(r.overall).toBe("NEEDS_INFO");
    expect(r.checks[0].outcome).toBe("UNKNOWN");
  });

  it("meets verified requirements", () => {
    const r = evaluateEligibility([pcm, pct75Verified, jeeRank], {
      class12Percent: 88, class12Subjects: ["physics", "chemistry", "mathematics", "english"],
      exams: [{ exam: "jee-main", rank: 12000 }],
    }, now);
    expect(r.overall).toBe("MEETS");
    expect(r.checks.every((c) => c.outcome === "SATISFIED")).toBe(true);
  });

  it("fails a verified requirement", () => {
    const r = evaluateEligibility([pct75Verified], { class12Percent: 70 }, now);
    expect(r.overall).toBe("NOT_MET");
    expect(r.checks[0].outcome).toBe("NOT_SATISFIED");
  });

  it("never marks an unverified rule as satisfied", () => {
    const r = evaluateEligibility([pct75Unverified], { class12Percent: 90 }, now);
    expect(r.checks[0].outcome).toBe("AWAITING_VERIFICATION");
    expect(r.overall).toBe("UNCONFIRMED");
  });

  it("flags a failed unverified rule as MAY_NOT_MEET", () => {
    const r = evaluateEligibility([pct75Unverified], { class12Percent: 60 }, now);
    expect(r.overall).toBe("MAY_NOT_MEET");
  });

  it("detects missing subjects", () => {
    const r = evaluateEligibility([pcm], { class12Subjects: ["physics", "chemistry", "biology"] }, now);
    expect(r.overall).toBe("NOT_MET");
    expect(r.checks[0].detail).toMatch(/mathematics/);
  });

  it("requires exam data and compares ranks", () => {
    expect(evaluateEligibility([jeeRank], {}, now).overall).toBe("NEEDS_INFO");
    expect(evaluateEligibility([jeeRank], { exams: [{ exam: "jee-main", rank: 300000 }] }, now).overall).toBe("NOT_MET");
    expect(evaluateEligibility([jeeRank], { exams: [{ exam: "jee-main", percentile: 99 }] }, now).overall).toBe("NEEDS_INFO");
  });

  it("treats stale verification as not verified", () => {
    const stale = { ...pct75Verified, verifiedAt: "2024-01-01" };
    expect(evaluateEligibility([stale], { class12Percent: 90 }, now).checks[0].outcome).toBe("AWAITING_VERIFICATION");
  });

  it("a verified failure outranks unknowns", () => {
    const r = evaluateEligibility([pct75Verified, jeeRank], { class12Percent: 50 }, now);
    expect(r.overall).toBe("NOT_MET");
  });
});
