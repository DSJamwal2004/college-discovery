import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

const sourceSelect = { select: { id: true, name: true, url: true, kind: true, retrievedAt: true, publisher: true } } as const;

export const profileInclude = {
  source: sourceSelect,
  programs: {
    orderBy: [{ level: "asc" }, { degree: "asc" }, { name: "asc" }],
    include: {
      source: sourceSelect,
      feeSource: sourceSelect,
      exams: { include: { exam: { select: { slug: true, shortName: true, name: true, status: true, website: true } } } },
      eligibility: {
        orderBy: { createdAt: "asc" },
        include: { exam: { select: { slug: true, shortName: true } }, source: sourceSelect },
      },
    },
  },
  placementStats: { orderBy: { year: "desc" }, include: { source: sourceSelect } },
  rankings: { orderBy: [{ year: "desc" }, { category: "asc" }], include: { source: sourceSelect } },
  accreditations: { include: { source: sourceSelect } },
  facilities: { orderBy: { name: "asc" } },
  scholarships: { include: { source: sourceSelect } },
  events: { orderBy: { startDate: "asc" }, include: { source: sourceSelect } },
} satisfies Prisma.CollegeInclude;

export type CollegeProfile = Prisma.CollegeGetPayload<{ include: typeof profileInclude }>;

export function getCollegeProfile(slug: string) {
  return db.college.findUnique({ where: { slug }, include: profileInclude });
}

export async function getCollegesForCompare(ids: string[]) {
  const rows = await db.college.findMany({
    where: { OR: [{ id: { in: ids } }, { slug: { in: ids } }] },
    include: profileInclude,
  });
  // Preserve the requested order
  return ids.map((k) => rows.find((r) => r.id === k || r.slug === k)).filter((r): r is CollegeProfile => !!r);
}

export async function platformStats() {
  const [colleges, programs, exams, verifiedRankings, verifiedRules, sources, states] = await Promise.all([
    db.college.count(),
    db.program.count(),
    db.exam.count(),
    db.ranking.count({ where: { status: "VERIFIED" } }),
    db.eligibilityRule.count({ where: { status: "VERIFIED" } }),
    db.dataSource.count({ where: { kind: { not: "LEGACY_IMPORT" } } }),
    db.college.groupBy({ by: ["state"] }).then((r) => r.length),
  ]);
  return { colleges, programs, exams, verifiedRankings, verifiedRules, sources, states };
}

export function topRanked(category: "Engineering" | "Management", take = 4) {
  return db.ranking.findMany({
    where: { body: "NIRF", category, status: "VERIFIED", rank: { not: null } },
    orderBy: [{ year: "desc" }, { rank: "asc" }],
    take,
    include: { college: { select: { slug: true, name: true, shortName: true, city: true, state: true, type: true } } },
  });
}

/** Distinct cities with their state, for the parser vocabulary and filters. */
export async function locationIndex() {
  const rows = await db.college.findMany({ select: { city: true, state: true }, distinct: ["city", "state"] });
  return rows;
}
