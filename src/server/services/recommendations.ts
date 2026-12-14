// Retrieval for the recommender: loads candidate institutions from the database, evaluates
// eligibility per programme and hands everything to the pure scorer in domain/recommend.
import { z } from "zod";
import { db } from "@/lib/db";
import { evaluateEligibility, type RuleInput, type StudentAcademics } from "@/server/domain/eligibility";
import { rankCandidates, DEFAULT_WEIGHTS, type Candidate, type Preferences } from "@/server/domain/recommend";
import { COLLEGE_TYPES, LEVELS, STREAMS, type Stream } from "@/lib/taxonomy";

const weight = z.number().min(0).max(5);
export const examResultSchema = z.object({
  exam: z.string().min(1).max(40),
  percentile: z.number().min(0).max(100).nullish(),
  rank: z.number().int().min(1).max(5_000_000).nullish(),
  score: z.number().min(0).max(10_000).nullish(),
});

export const preferencesSchema = z.object({
  streams: z.array(z.enum(STREAMS)).max(10).optional(),
  level: z.enum(LEVELS).nullish(),
  interests: z.array(z.string().max(60)).max(10).optional(),
  states: z.array(z.string().max(60)).max(36).optional(),
  cities: z.array(z.string().max(60)).max(20).optional(),
  maxAnnualBudget: z.number().int().positive().max(1e8).nullish(),
  collegeTypes: z.array(z.enum(COLLEGE_TYPES)).max(4).optional(),
  weights: z.object({ course: weight, budget: weight, location: weight, eligibility: weight, type: weight, ranking: weight }).partial().optional(),
});

export const academicsSchema = z.object({
  class12Percent: z.number().min(0).max(100).nullish(),
  class12Subjects: z.array(z.string().max(40)).max(12).nullish(),
  graduationPercent: z.number().min(0).max(100).nullish(),
  exams: z.array(examResultSchema).max(10).nullish(),
});

const NIRF_CATEGORY: Partial<Record<Stream, string>> = { ENGINEERING: "Engineering", MANAGEMENT: "Management" };

type RuleRow = {
  id: string; qualification: "CLASS_12" | "GRADUATION"; minPercent: number | null; requiredSubjects: string[];
  minExamPercentile: number | null; maxExamRank: number | null; notes: string | null; academicYear: string | null;
  status: "VERIFIED" | "UNVERIFIED" | "OUTDATED" | "DISPUTED"; verifiedAt: Date | null;
  exam: { slug: string; shortName: string } | null; source: { name: string; url: string } | null;
};

export function toRuleInput(r: RuleRow): RuleInput {
  return { ...r, exam: r.exam, source: r.source };
}

export async function loadCandidates(prefs: Preferences, academics: StudentAcademics, opts: { collegeIds?: string[] } = {}): Promise<Candidate[]> {
  const colleges = await db.college.findMany({
    where: {
      ...(opts.collegeIds ? { id: { in: opts.collegeIds } } : {}),
      programs: {
        some: {
          ...(prefs.streams?.length ? { stream: { in: prefs.streams } } : {}),
          ...(prefs.level ? { level: prefs.level } : {}),
        },
      },
    },
    include: {
      programs: {
        include: {
          eligibility: { include: { exam: { select: { slug: true, shortName: true } }, source: { select: { name: true, url: true } } } },
        },
      },
      rankings: { where: { body: "NIRF", status: "VERIFIED" }, orderBy: { year: "desc" } },
    },
    take: 500,
  });

  return colleges.map((c) => {
    const category = prefs.streams?.length === 1 ? NIRF_CATEGORY[prefs.streams[0]] : NIRF_CATEGORY[c.category as Stream];
    const r = c.rankings.find((x) => x.category === category);
    return {
      id: c.id, slug: c.slug, name: c.name, shortName: c.shortName, city: c.city, state: c.state, type: c.type, website: c.website,
      nirf: r ? { rank: r.rank, rankBand: r.rankBand, category: r.category, year: r.year } : null,
      programs: c.programs.map((p) => ({
        id: p.id, name: p.name, degree: p.degree, level: p.level, stream: p.stream, specialization: p.specialization,
        durationYears: p.durationYears, totalFee: p.totalFee, annualFee: p.annualFee, feeAcademicYear: p.feeAcademicYear, feeStatus: p.feeStatus,
        eligibility: evaluateEligibility(p.eligibility.map(toRuleInput), academics),
      })),
    };
  });
}

export async function recommend(prefs: Preferences, academics: StudentAcademics, limit = 20) {
  const candidates = await loadCandidates(prefs, academics);
  const ranked = rankCandidates(candidates, prefs);
  return { results: ranked.slice(0, limit), considered: candidates.length, weights: { ...DEFAULT_WEIGHTS, ...(prefs.weights ?? {}) } };
}
