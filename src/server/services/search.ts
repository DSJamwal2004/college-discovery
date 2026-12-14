// College discovery search. Every filter is optional and composable; the whole query runs in
// Postgres (trigram fuzzy matching, programme-level filters, fee estimates) so it scales with
// the dataset instead of filtering in memory.
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { COLLEGE_TYPES, LEVELS, STREAMS, specializationLabel } from "@/lib/taxonomy";
import { list } from "@/server/http";

const enumList = <T extends readonly [string, ...string[]]>(values: T) =>
  list.pipe(z.array(z.enum(values)).optional());

export const searchSchema = z.object({
  q: z.string().trim().max(120).optional(),
  stream: enumList(STREAMS),
  level: enumList(LEVELS),
  spec: list,
  state: list,
  city: list,
  type: enumList(COLLEGE_TYPES),
  exam: list,
  maxAnnualFee: z.coerce.number().int().positive().max(1e8).optional(),
  maxTotalFee: z.coerce.number().int().positive().max(1e9).optional(),
  ranked: z.enum(["1", "true"]).optional(),
  sort: z.enum(["relevance", "name", "fee_asc", "fee_desc", "ranking"]).optional(),
  page: z.coerce.number().int().min(1).max(500).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(12),
});
export type SearchInput = z.input<typeof searchSchema>;
export type SearchParams = z.output<typeof searchSchema>;

export interface SearchHit {
  id: string;
  slug: string;
  name: string;
  shortName: string | null;
  city: string;
  state: string;
  type: string;
  category: string;
  established: number | null;
  website: string | null;
  status: string;
  matchedPrograms: number;
  totalPrograms: number;
  minAnnualFee: number | null;
  minAnnualFeeEstimated: boolean;
  feesVerified: boolean;
  nirf: { rank: number; category: string; year: number } | null;
  highlights: string[]; // matching programme names
  why: string[];
}

export interface SearchResult {
  hits: SearchHit[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  facets: {
    stream: Record<string, number>;
    state: Record<string, number>;
    type: Record<string, number>;
    exam: Record<string, number>;
  };
}

const NONE = Prisma.sql`TRUE`;

function programConditions(p: SearchParams) {
  const conds: Prisma.Sql[] = [];
  if (p.stream?.length) conds.push(Prisma.sql`p."stream"::text IN (${Prisma.join(p.stream)})`);
  if (p.level?.length) conds.push(Prisma.sql`p."level"::text IN (${Prisma.join(p.level)})`);
  if (p.spec?.length) conds.push(Prisma.sql`p."specialization" IN (${Prisma.join(p.spec)})`);
  if (p.exam?.length)
    conds.push(Prisma.sql`EXISTS (SELECT 1 FROM "program_exams" pe JOIN "exams" e ON e."id" = pe."examId"
      WHERE pe."programId" = p."id" AND e."slug" IN (${Prisma.join(p.exam)}))`);
  if (p.maxAnnualFee) conds.push(Prisma.sql`p.annual_est <= ${p.maxAnnualFee}`);
  if (p.maxTotalFee) conds.push(Prisma.sql`p."fees" <= ${p.maxTotalFee}`);
  return conds;
}

export function hasProgramFilters(p: SearchParams) {
  return programConditions(p).length > 0;
}

function collegeConditions(p: SearchParams) {
  const conds: Prisma.Sql[] = [];
  if (p.state?.length) conds.push(Prisma.sql`lower(c."state") IN (${Prisma.join(p.state.map((s) => s.toLowerCase()))})`);
  if (p.city?.length) conds.push(Prisma.sql`lower(c."city") IN (${Prisma.join(p.city.map((s) => s.toLowerCase()))})`);
  if (p.type?.length) conds.push(Prisma.sql`c."type"::text IN (${Prisma.join(p.type)})`);
  if (p.ranked) conds.push(Prisma.sql`nirf.rank IS NOT NULL`);
  if (p.q) {
    const q = p.q.toLowerCase();
    const like = `%${q.replace(/[%_\\]/g, (m) => `\\${m}`)}%`;
    conds.push(Prisma.sql`(
      lower(c."name") LIKE ${like} OR lower(coalesce(c."shortName", '')) LIKE ${like}
      OR lower(c."city") LIKE ${like} OR lower(c."state") LIKE ${like}
      OR word_similarity(${q}, lower(c."name")) > 0.45
      OR word_similarity(${q}, lower(coalesce(c."shortName", ''))) > 0.45
      OR word_similarity(${q}, lower(c."city")) > 0.5
      OR EXISTS (SELECT 1 FROM "courses" pq WHERE pq."collegeId" = c."id"
                 AND (lower(pq."name") LIKE ${like} OR word_similarity(${q}, lower(pq."name")) > 0.5))
    )`);
  }
  return conds;
}

function and(conds: Prisma.Sql[]) {
  return conds.length ? Prisma.join(conds, " AND ") : NONE;
}

/** Shared CTE: programmes with an annual-fee estimate, filtered; colleges with their match stats. */
function baseQuery(p: SearchParams) {
  const progConds = programConditions(p);
  const requireProgram = progConds.length > 0;
  const q = p.q?.toLowerCase() ?? "";
  return Prisma.sql`
    WITH prog AS (
      SELECT p.*, COALESCE(p."annualFee", ROUND(p."fees"::numeric / NULLIF(p."duration", 0))::int) AS annual_est,
             (p."annualFee" IS NULL AND p."fees" IS NOT NULL) AS annual_is_est
      FROM "courses" p
    ),
    matched AS (
      SELECT p."collegeId", COUNT(*)::int AS n, MIN(p.annual_est) AS min_annual,
             bool_or(p.annual_is_est) FILTER (WHERE p.annual_est IS NOT NULL) AS min_is_est,
             bool_and(p."feeStatus" = 'VERIFIED') FILTER (WHERE p.annual_est IS NOT NULL) AS fees_verified,
             array_agg(p."degree" || ' ' || p."name" ORDER BY p."name") AS names
      FROM prog p WHERE ${and(progConds)} GROUP BY p."collegeId"
    ),
    base AS (
      SELECT c."id", m.n, m.min_annual, m.min_is_est, m.fees_verified, m.names,
             nirf.rank AS nirf_rank, nirf.category AS nirf_category, nirf.year AS nirf_year,
             ${q ? Prisma.sql`GREATEST(word_similarity(${q}, lower(c."name")), word_similarity(${q}, lower(coalesce(c."shortName", ''))), word_similarity(${q}, lower(c."city")))` : Prisma.sql`0`}::float AS score,
             c."name"
      FROM "colleges" c
      ${requireProgram ? Prisma.sql`JOIN` : Prisma.sql`LEFT JOIN`} matched m ON m."collegeId" = c."id"
      LEFT JOIN LATERAL (
        SELECT r."rank", r."category", r."year" FROM "rankings" r
        WHERE r."collegeId" = c."id" AND r."body" = 'NIRF' AND r."status" = 'VERIFIED' AND r."rank" IS NOT NULL
        ${rankCategory(p) ? Prisma.sql`AND r."category" = ${rankCategory(p)}` : Prisma.empty}
        ORDER BY r."year" DESC, r."rank" ASC LIMIT 1
      ) nirf ON TRUE
      WHERE ${and(collegeConditions(p))}
    )`;
}

/** NIRF category that matches a single requested stream; ranks from different categories are not comparable. */
export function rankCategory(p: Pick<SearchParams, "stream">): string | null {
  if (p.stream?.length !== 1) return null;
  return { ENGINEERING: "Engineering", MANAGEMENT: "Management", MEDICAL: "Medical", LAW: "Law", PHARMACY: "Pharmacy" }[p.stream[0] as string] ?? null;
}

export function defaultSort(p: SearchParams) {
  return p.sort ?? (p.q ? "relevance" : rankCategory(p) ? "ranking" : "name");
}

function orderBy(p: SearchParams) {
  switch (defaultSort(p)) {
    case "name":
      return Prisma.sql`ORDER BY b."name" ASC`;
    case "fee_asc":
      return Prisma.sql`ORDER BY b.min_annual ASC NULLS LAST, b."name"`;
    case "fee_desc":
      return Prisma.sql`ORDER BY b.min_annual DESC NULLS LAST, b."name"`;
    case "relevance":
      return Prisma.sql`ORDER BY b.score DESC, b.nirf_rank ASC NULLS LAST, b."name"`;
    case "ranking":
    default:
      // Unranked institutions are listed after ranked ones, alphabetically: no rank ≠ low rank.
      // Without a single stream, ranks are grouped by NIRF category so categories never interleave.
      return Prisma.sql`ORDER BY b.nirf_category ASC NULLS LAST, b.nirf_rank ASC NULLS LAST, b."name"`;
  }
}

type Row = {
  id: string;
  n: number | null;
  min_annual: number | null;
  min_is_est: boolean | null;
  fees_verified: boolean | null;
  names: string[] | null;
  nirf_rank: number | null;
  nirf_category: string | null;
  nirf_year: number | null;
  total: bigint;
};

export async function searchColleges(input: SearchParams): Promise<SearchResult> {
  const p = input;
  const offset = (p.page - 1) * p.limit;
  const rows = await db.$queryRaw<Row[]>`
    ${baseQuery(p)}
    SELECT b.*, COUNT(*) OVER() AS total FROM base b
    ${orderBy(p)} LIMIT ${p.limit} OFFSET ${offset}`;
  const total = rows.length ? Number(rows[0].total) : await countOnly(p);

  const colleges = await db.college.findMany({
    where: { id: { in: rows.map((r) => r.id) } },
    select: {
      id: true, slug: true, name: true, shortName: true, city: true, state: true, type: true, category: true,
      established: true, website: true, status: true, _count: { select: { programs: true } },
    },
  });
  const byId = new Map(colleges.map((c) => [c.id, c]));
  const progFiltered = hasProgramFilters(p);

  const hits: SearchHit[] = rows
    .filter((r) => byId.has(r.id))
    .map((r) => {
      const c = byId.get(r.id)!;
      const why: string[] = [];
      if (p.spec?.length || p.stream?.length || p.level?.length) why.push(`${r.n} matching programme${r.n === 1 ? "" : "s"}`);
      if (p.exam?.length) why.push(`Accepts ${p.exam.join(", ").toUpperCase()}`);
      if (p.maxAnnualFee && r.min_annual != null) why.push(`From ₹${(r.min_annual / 1e5).toFixed(1)} L/yr${r.min_is_est ? " (est.)" : ""}`);
      if (p.state?.length || p.city?.length) why.push(`In ${c.city}, ${c.state}`);
      return {
        ...c,
        totalPrograms: c._count.programs,
        matchedPrograms: r.n ?? 0,
        minAnnualFee: r.min_annual,
        minAnnualFeeEstimated: !!r.min_is_est,
        feesVerified: !!r.fees_verified,
        nirf: r.nirf_rank ? { rank: r.nirf_rank, category: r.nirf_category!, year: r.nirf_year! } : null,
        highlights: progFiltered ? (r.names ?? []).slice(0, 3) : [],
        why,
      };
    });

  return { hits, total, page: p.page, limit: p.limit, totalPages: Math.ceil(total / p.limit), facets: await facets(p) };
}

async function countOnly(p: SearchParams) {
  const r = await db.$queryRaw<{ n: bigint }[]>`${baseQuery(p)} SELECT COUNT(*) AS n FROM base`;
  return Number(r[0]?.n ?? 0);
}

/** Facet counts over the current result set (all pages). */
async function facets(p: SearchParams): Promise<SearchResult["facets"]> {
  const rows = await db.$queryRaw<{ dim: string; key: string; n: bigint }[]>`
    ${baseQuery(p)}
    SELECT 'state' AS dim, c."state" AS key, COUNT(*) AS n FROM base b JOIN "colleges" c ON c."id" = b."id" GROUP BY c."state"
    UNION ALL
    SELECT 'type', c."type"::text, COUNT(*) FROM base b JOIN "colleges" c ON c."id" = b."id" GROUP BY c."type"
    UNION ALL
    SELECT 'stream', s.stream, COUNT(DISTINCT s."collegeId") FROM base b
      JOIN (SELECT DISTINCT "collegeId", "stream"::text AS stream FROM "courses") s ON s."collegeId" = b."id" GROUP BY s.stream
    UNION ALL
    SELECT 'exam', e."slug", COUNT(DISTINCT p."collegeId") FROM base b
      JOIN "courses" p ON p."collegeId" = b."id" JOIN "program_exams" pe ON pe."programId" = p."id"
      JOIN "exams" e ON e."id" = pe."examId" GROUP BY e."slug"`;
  const out: SearchResult["facets"] = { stream: {}, state: {}, type: {}, exam: {} };
  for (const r of rows) out[r.dim as keyof typeof out][r.key] = Number(r.n);
  return out;
}

export interface Suggestion {
  kind: "college" | "course" | "city" | "exam";
  label: string;
  sublabel?: string;
  href: string;
}

/** Autocomplete across colleges, specialisations, cities and exams (typo tolerant). */
export async function suggest(raw: string): Promise<Suggestion[]> {
  const q = raw.trim().toLowerCase().slice(0, 60);
  if (q.length < 2) return [];
  const like = `%${q.replace(/[%_\\]/g, (m) => `\\${m}`)}%`;
  const [colleges, courses, cities, exams] = await Promise.all([
    db.$queryRaw<{ slug: string; name: string; city: string; state: string }[]>`
      SELECT slug, name, city, state FROM "colleges"
      WHERE lower(name) LIKE ${like} OR lower(coalesce("shortName", '')) LIKE ${like}
         OR word_similarity(${q}, lower(name)) > 0.4 OR word_similarity(${q}, lower(coalesce("shortName", ''))) > 0.4
      ORDER BY GREATEST(word_similarity(${q}, lower(name)), word_similarity(${q}, lower(coalesce("shortName", '')))) DESC LIMIT 5`,
    db.$queryRaw<{ specialization: string; n: bigint }[]>`
      SELECT specialization, COUNT(DISTINCT "collegeId") n FROM "courses"
      WHERE specialization IS NOT NULL AND (specialization LIKE ${like} OR lower(name) LIKE ${like} OR word_similarity(${q}, specialization) > 0.5)
      GROUP BY specialization ORDER BY n DESC LIMIT 3`,
    db.$queryRaw<{ city: string; state: string; n: bigint }[]>`
      SELECT city, state, COUNT(*) n FROM "colleges" WHERE lower(city) LIKE ${like} OR word_similarity(${q}, lower(city)) > 0.5
      GROUP BY city, state ORDER BY n DESC LIMIT 3`,
    db.$queryRaw<{ slug: string; shortName: string; name: string }[]>`
      SELECT slug, "shortName", name FROM "exams" WHERE lower("shortName") LIKE ${like} OR lower(name) LIKE ${like} LIMIT 3`,
  ]);
  return [
    ...colleges.map((c) => ({ kind: "college" as const, label: c.name, sublabel: `${c.city}, ${c.state}`, href: `/colleges/${c.slug}` })),
    ...courses.map((c) => ({ kind: "course" as const, label: specializationLabel(c.specialization) ?? c.specialization, sublabel: `${c.n} ${Number(c.n) === 1 ? "college" : "colleges"}`, href: `/courses/${encodeURIComponent(c.specialization)}` })),
    ...cities.map((c) => ({ kind: "city" as const, label: c.city, sublabel: `${c.state} · ${c.n} ${Number(c.n) === 1 ? "college" : "colleges"}`, href: `/discover?city=${encodeURIComponent(c.city)}` })),
    ...exams.map((e) => ({ kind: "exam" as const, label: e.shortName, sublabel: e.name, href: `/exams/${e.slug}` })),
  ];
}
