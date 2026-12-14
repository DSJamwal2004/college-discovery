// Course (specialisation) and exam discovery, independent of a single college.
import { db } from "@/lib/db";
import { SPECIALIZATIONS, specializationLabel } from "@/lib/taxonomy";

export interface CourseSummary {
  key: string;
  label: string;
  stream: string;
  colleges: number;
  programmes: number;
  degrees: string[];
  minAnnual: number | null;
  maxAnnual: number | null;
  exams: string[];
}

export async function listCourses(): Promise<CourseSummary[]> {
  const rows = await db.$queryRaw<
    { key: string; stream: string; colleges: bigint; programmes: bigint; degrees: string[]; min_annual: number | null; max_annual: number | null; exams: string[] | null }[]
  >`
    SELECT p.specialization AS key, MIN(p.stream::text) AS stream,
           COUNT(DISTINCT p."collegeId") AS colleges, COUNT(*) AS programmes,
           array_agg(DISTINCT p.degree) AS degrees,
           MIN(COALESCE(p."annualFee", ROUND(p.fees::numeric / NULLIF(p.duration, 0))))::int AS min_annual,
           MAX(COALESCE(p."annualFee", ROUND(p.fees::numeric / NULLIF(p.duration, 0))))::int AS max_annual,
           array_remove(array_agg(DISTINCT e."shortName"), NULL) AS exams
    FROM "courses" p
    LEFT JOIN "program_exams" pe ON pe."programId" = p.id
    LEFT JOIN "exams" e ON e.id = pe."examId"
    WHERE p.specialization IS NOT NULL
    GROUP BY p.specialization ORDER BY colleges DESC, key`;
  return rows.map((r) => ({
    key: r.key,
    label: specializationLabel(r.key) ?? r.key,
    stream: r.stream,
    colleges: Number(r.colleges),
    programmes: Number(r.programmes),
    degrees: r.degrees,
    minAnnual: r.min_annual,
    maxAnnual: r.max_annual,
    exams: r.exams ?? [],
  }));
}

export async function getCourse(key: string) {
  const spec = SPECIALIZATIONS.find((s) => s.key === key);
  const programs = await db.program.findMany({
    where: { specialization: key },
    orderBy: [{ level: "asc" }, { college: { name: "asc" } }],
    include: {
      college: { select: { slug: true, name: true, shortName: true, city: true, state: true, type: true, rankings: { where: { status: "VERIFIED", body: "NIRF" }, orderBy: { year: "desc" } } } },
      exams: { include: { exam: { select: { slug: true, shortName: true } } } },
    },
  });
  if (!programs.length) return null;
  const related = await db.program.groupBy({
    by: ["specialization"],
    where: { stream: programs[0].stream, specialization: { not: key } },
    _count: { _all: true },
    orderBy: { _count: { specialization: "desc" } },
    take: 6,
  });
  return {
    key,
    label: spec?.label ?? specializationLabel(key) ?? key,
    stream: programs[0].stream,
    programs,
    related: related.filter((r) => r.specialization).map((r) => ({ key: r.specialization!, label: specializationLabel(r.specialization) ?? r.specialization!, count: r._count._all })),
  };
}

export function listExams() {
  return db.exam.findMany({
    orderBy: [{ level: "asc" }, { shortName: "asc" }],
    include: { source: { select: { name: true, url: true, retrievedAt: true } }, _count: { select: { programs: true } } },
  });
}

export function getExam(slug: string) {
  return db.exam.findUnique({
    where: { slug },
    include: {
      source: { select: { name: true, url: true, retrievedAt: true, kind: true, publisher: true } },
      programs: {
        include: {
          program: { select: { id: true, name: true, degree: true, college: { select: { slug: true, name: true, shortName: true, city: true, state: true } } } },
        },
      },
      events: { orderBy: { startDate: "asc" }, include: { source: { select: { name: true, url: true } } } },
    },
  });
}
