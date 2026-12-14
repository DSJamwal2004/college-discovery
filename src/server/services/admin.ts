// Administrative data management. All mutations are audited and enforce the provenance rule:
// a record can only be marked VERIFIED if it cites a data source.
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { badRequest, notFound } from "@/server/http";
import { COLLEGE_TYPES, STREAMS, LEVELS, normalizeSpecialization, classifyDegree, slugify, type Stream } from "@/lib/taxonomy";
import { STALE_AFTER_DAYS } from "@/lib/provenance";
import { resetVocabularyCache } from "@/server/ai/assistant";

const STATUSES = ["VERIFIED", "UNVERIFIED", "OUTDATED", "DISPUTED"] as const;
const url = z.string().trim().url().max(500).refine((u) => /^https?:\/\//.test(u), "Must be an http(s) URL");
const academicYear = z.string().regex(/^\d{4}-\d{2}$/, "Use the form 2025-26");

export async function audit(actorId: string | null, action: string, entityType: string, entityId: string, changes?: unknown) {
  await db.auditLog.create({ data: { actorId, action, entityType, entityId, changes: (changes ?? undefined) as Prisma.InputJsonValue | undefined } });
}

function diff<T extends Record<string, unknown>>(before: T, after: Partial<T>) {
  const out: Record<string, { from: unknown; to: unknown }> = {};
  for (const [k, v] of Object.entries(after)) {
    if (v === undefined) continue;
    const prev = before[k];
    if (JSON.stringify(prev) !== JSON.stringify(v)) out[k] = { from: prev, to: v };
  }
  return out;
}

async function assertVerifiable(status: string | undefined, sourceId: string | null | undefined) {
  if (status !== "VERIFIED") return;
  if (!sourceId) throw badRequest("A record can only be marked Verified when it cites a data source.");
  const src = await db.dataSource.findUnique({ where: { id: sourceId } });
  if (!src) throw badRequest("Unknown data source.");
  if (src.kind === "LEGACY_IMPORT") throw badRequest("The legacy seed is not an official source. Add the official source first.");
}

// ── Dashboard
export async function dashboard() {
  const staleBefore = new Date(Date.now() - STALE_AFTER_DAYS * 86_400_000);
  const [colleges, programs, collegeStatus, feeStatus, ruleStatus, rankings, openReports, missingWebsite, missingFees, missingYear, noRules, stale, recentAudit, imports, users] =
    await Promise.all([
      db.college.count(),
      db.program.count(),
      db.college.groupBy({ by: ["status"], _count: { _all: true } }),
      db.program.groupBy({ by: ["feeStatus"], _count: { _all: true } }),
      db.eligibilityRule.groupBy({ by: ["status"], _count: { _all: true } }),
      db.ranking.count({ where: { status: "VERIFIED" } }),
      db.dataReport.count({ where: { status: "OPEN" } }),
      db.college.count({ where: { website: null } }),
      db.program.count({ where: { totalFee: null, annualFee: null } }),
      db.program.count({ where: { OR: [{ totalFee: { not: null } }, { annualFee: { not: null } }], feeAcademicYear: null } }),
      db.program.count({ where: { eligibility: { none: {} } } }),
      db.program.count({ where: { feeStatus: "VERIFIED", verifiedAt: { lt: staleBefore } } }),
      db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 12, include: { actor: { select: { email: true } } } }),
      db.importJob.findMany({ orderBy: { createdAt: "desc" }, take: 5 }),
      db.user.groupBy({ by: ["role"], _count: { _all: true } }),
    ]);
  const toMap = (rows: { _count: { _all: number } }[], key: string) =>
    Object.fromEntries(rows.map((r) => [(r as unknown as Record<string, string>)[key], r._count._all]));
  return {
    totals: { colleges, programs, verifiedRankings: rankings, openReports },
    status: { colleges: toMap(collegeStatus, "status"), fees: toMap(feeStatus, "feeStatus"), eligibility: toMap(ruleStatus, "status") },
    gaps: { missingWebsite, missingFees, feesWithoutAcademicYear: missingYear, programsWithoutEligibility: noRules, staleVerifiedFees: stale },
    users: toMap(users, "role"),
    recentAudit,
    imports,
  };
}

// ── Colleges
export const collegeUpdateSchema = z.object({
  name: z.string().trim().min(3).max(200).optional(),
  shortName: z.string().trim().max(60).nullish(),
  description: z.string().trim().max(4000).nullish(),
  city: z.string().trim().min(2).max(80).optional(),
  state: z.string().trim().min(2).max(80).optional(),
  type: z.enum(COLLEGE_TYPES).optional(),
  category: z.enum(STREAMS).optional(),
  established: z.number().int().min(1800).max(new Date().getFullYear()).nullish(),
  affiliation: z.string().trim().max(200).nullish(),
  website: url.nullish(),
  admissionsUrl: url.nullish(),
  phone: z.string().trim().max(40).nullish(),
  email: z.string().trim().email().max(200).nullish(),
  status: z.enum(STATUSES).optional(),
  sourceId: z.string().max(40).nullish(),
});

export async function listCollegesAdmin(q?: string) {
  return db.college.findMany({
    where: q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { slug: { contains: q.toLowerCase() } }] } : {},
    orderBy: { name: "asc" },
    select: {
      id: true, slug: true, name: true, city: true, state: true, status: true, website: true, updatedAt: true,
      _count: { select: { programs: true, reports: true } },
    },
  });
}

export async function getCollegeAdmin(id: string) {
  const c = await db.college.findUnique({
    where: { id },
    include: {
      source: true,
      programs: { orderBy: { name: "asc" }, include: { feeSource: true, source: true, _count: { select: { eligibility: true } } } },
      reports: { orderBy: { createdAt: "desc" }, take: 20 },
    },
  });
  if (!c) throw notFound("College");
  const history = await db.auditLog.findMany({ where: { entityType: "College", entityId: id }, orderBy: { createdAt: "desc" }, take: 20, include: { actor: { select: { email: true } } } });
  return { ...c, history };
}

export async function updateCollege(actorId: string, id: string, input: z.infer<typeof collegeUpdateSchema>) {
  const before = await db.college.findUnique({ where: { id } });
  if (!before) throw notFound("College");
  await assertVerifiable(input.status ?? before.status, input.sourceId === undefined ? before.sourceId : input.sourceId);
  const data: Prisma.CollegeUncheckedUpdateInput = { ...input };
  if (input.status === "VERIFIED" && before.status !== "VERIFIED") data.verifiedAt = new Date();
  const changes = diff(before as unknown as Record<string, unknown>, input as Record<string, unknown>);
  const after = await db.college.update({ where: { id }, data });
  if (Object.keys(changes).length) await audit(actorId, "college.update", "College", id, changes);
  resetVocabularyCache();
  return after;
}

// ── Programmes
export const programSchema = z.object({
  name: z.string().trim().min(2).max(200),
  degree: z.string().trim().min(1).max(40),
  durationYears: z.number().int().min(1).max(7),
  totalSeats: z.number().int().min(1).max(100000).nullish(),
  totalFee: z.number().int().min(0).max(1e9).nullish(),
  annualFee: z.number().int().min(0).max(1e8).nullish(),
  feeAcademicYear: academicYear.nullish(),
  feeStatus: z.enum(STATUSES).optional(),
  feeSourceId: z.string().max(40).nullish(),
  status: z.enum(STATUSES).optional(),
  sourceId: z.string().max(40).nullish(),
  level: z.enum(LEVELS).optional(),
  stream: z.enum(STREAMS).optional(),
});

export async function createProgram(actorId: string, collegeId: string, input: z.infer<typeof programSchema>) {
  const college = await db.college.findUnique({ where: { id: collegeId } });
  if (!college) throw notFound("College");
  await assertVerifiable(input.status, input.sourceId);
  await assertVerifiable(input.feeStatus, input.feeSourceId);
  const cls = classifyDegree(input.degree, college.category as Stream);
  const p = await db.program.create({
    data: {
      ...input,
      collegeId,
      level: input.level ?? cls.level,
      stream: input.stream ?? cls.stream,
      specialization: normalizeSpecialization(input.name),
      verifiedAt: input.status === "VERIFIED" || input.feeStatus === "VERIFIED" ? new Date() : null,
    },
  });
  await audit(actorId, "program.create", "Program", p.id, { collegeId, ...input });
  return p;
}

export async function updateProgram(actorId: string, id: string, input: Partial<z.infer<typeof programSchema>>) {
  const before = await db.program.findUnique({ where: { id } });
  if (!before) throw notFound("Programme");
  await assertVerifiable(input.status ?? before.status, input.sourceId === undefined ? before.sourceId : input.sourceId);
  await assertVerifiable(input.feeStatus ?? before.feeStatus, input.feeSourceId === undefined ? before.feeSourceId : input.feeSourceId);
  const feeChanged = input.totalFee !== undefined || input.annualFee !== undefined || input.feeAcademicYear !== undefined;
  const data: Prisma.ProgramUncheckedUpdateInput = { ...input };
  if (input.name) data.specialization = normalizeSpecialization(input.name);
  // Changing a verified fee without re-verifying it makes it unverified again.
  if (feeChanged && input.feeStatus === undefined && before.feeStatus === "VERIFIED") data.feeStatus = "UNVERIFIED";
  if (input.status === "VERIFIED" || input.feeStatus === "VERIFIED") data.verifiedAt = new Date();
  const changes = diff(before as unknown as Record<string, unknown>, data as Record<string, unknown>);
  const p = await db.program.update({ where: { id }, data });
  if (Object.keys(changes).length) await audit(actorId, "program.update", "Program", id, changes);
  return p;
}

export async function deleteProgram(actorId: string, id: string) {
  const before = await db.program.findUnique({ where: { id } });
  if (!before) throw notFound("Programme");
  await db.program.delete({ where: { id } });
  await audit(actorId, "program.delete", "Program", id, before);
}

// ── Sources
export const sourceSchema = z.object({
  name: z.string().trim().min(3).max(200),
  publisher: z.string().trim().max(200).nullish(),
  url,
  kind: z.enum(["OFFICIAL_INSTITUTION", "GOVERNMENT", "REGULATOR", "EXAM_BODY", "ADMIN_ENTRY"]),
  retrievedAt: z.coerce.date().max(new Date(Date.now() + 86_400_000)),
  notes: z.string().max(1000).nullish(),
});

export function listSources() {
  return db.dataSource.findMany({ orderBy: { createdAt: "desc" } });
}

export async function createSource(actorId: string, input: z.infer<typeof sourceSchema>) {
  const s = await db.dataSource.upsert({ where: { url_kind: { url: input.url, kind: input.kind } }, update: input, create: input });
  await audit(actorId, "source.upsert", "DataSource", s.id, input);
  return s;
}

// ── Reports from students
export const reportSchema = z.object({
  collegeId: z.string().max(40).optional(),
  programId: z.string().max(40).optional(),
  field: z.string().trim().max(80).optional(),
  message: z.string().trim().min(10).max(2000),
  evidenceUrl: url.optional().or(z.literal("").transform(() => undefined)),
});

export async function createReport(reporterId: string | null, input: z.infer<typeof reportSchema>) {
  if (!input.collegeId && !input.programId) throw badRequest("Say which college or programme the report is about.");
  if (input.collegeId && !(await db.college.findUnique({ where: { id: input.collegeId }, select: { id: true } }))) throw notFound("College");
  if (input.programId && !(await db.program.findUnique({ where: { id: input.programId }, select: { id: true } }))) throw notFound("Programme");
  return db.dataReport.create({ data: { ...input, reporterId }, select: { id: true, status: true, createdAt: true } });
}

export function listReports(status?: "OPEN" | "RESOLVED" | "REJECTED") {
  return db.dataReport.findMany({
    where: status ? { status } : {},
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { college: { select: { id: true, name: true, slug: true } }, program: { select: { id: true, name: true, degree: true } }, reporter: { select: { email: true } } },
  });
}

export const resolveSchema = z.object({ status: z.enum(["RESOLVED", "REJECTED"]), resolution: z.string().trim().min(3).max(1000), markDisputed: z.boolean().optional() });

export async function resolveReport(actorId: string, id: string, input: z.infer<typeof resolveSchema>) {
  const r = await db.dataReport.findUnique({ where: { id } });
  if (!r) throw notFound("Report");
  await db.dataReport.update({ where: { id }, data: { status: input.status, resolution: input.resolution, resolvedById: actorId, resolvedAt: new Date() } });
  if (input.markDisputed) {
    if (r.programId) await db.program.update({ where: { id: r.programId }, data: { feeStatus: "DISPUTED" } });
    else if (r.collegeId) await db.college.update({ where: { id: r.collegeId }, data: { status: "DISPUTED" } });
  }
  await audit(actorId, "report.resolve", "DataReport", id, input);
}

export function listAudit(take = 100) {
  return db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take, include: { actor: { select: { email: true } } } });
}

// ── Bulk import (CSV) ───────────────────────────────────────────────

/** RFC 4180 CSV parser (quoted fields, escaped quotes, CRLF). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const src = text.replace(/^﻿/, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += ch;
  }
  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

const blankToUndef = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const optNum = (schema: z.ZodNumber) => z.preprocess(blankToUndef, z.coerce.number().pipe(schema).optional());

export const importRowSchema = z.object({
  college_slug: z.preprocess(blankToUndef, z.string().regex(/^[a-z0-9-]+$/).max(80).optional()),
  college_name: z.string().trim().min(3).max(200),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  type: z.preprocess((v) => (typeof v === "string" ? v.trim().toUpperCase() : v), z.enum(COLLEGE_TYPES)),
  category: z.preprocess((v) => (typeof v === "string" ? v.trim().toUpperCase().replace(/\s+/g, "_") : v), z.enum(STREAMS)),
  website: z.preprocess(blankToUndef, url.optional()),
  program_name: z.string().trim().min(2).max(200),
  degree: z.string().trim().min(1).max(40),
  duration_years: z.coerce.number().int().min(1).max(7),
  total_fee: optNum(z.number().int().min(1000).max(1e9)),
  annual_fee: optNum(z.number().int().min(1000).max(1e8)),
  fee_academic_year: z.preprocess(blankToUndef, academicYear.optional()),
  source_url: z.preprocess(blankToUndef, url.optional()),
  source_name: z.preprocess(blankToUndef, z.string().trim().max(200).optional()),
});
export const IMPORT_COLUMNS = Object.keys(importRowSchema.shape);

function norm(s: string) {
  return s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, " ").trim();
}

export interface ImportOutcome {
  jobId: string;
  status: "COMPLETED" | "PARTIAL" | "FAILED";
  totalRows: number;
  created: number;
  updated: number;
  failed: number;
  errors: { row: number; message: string }[];
}

/**
 * Imports colleges and programmes. Imported values are always UNVERIFIED: a source URL is
 * recorded for traceability, but a person must check it before anything is marked Verified.
 * Duplicates: colleges match on slug, else on normalised name + city; programmes on
 * normalised degree + name within the college.
 */
export async function importCsv(actorId: string, filename: string | null, text: string, dryRun = false): Promise<ImportOutcome> {
  const rows = parseCsv(text);
  const errors: ImportOutcome["errors"] = [];
  if (rows.length < 2) throw badRequest("The file needs a header row and at least one data row.");
  const header = rows[0].map((h) => h.trim().toLowerCase());
  const missing = ["college_name", "city", "state", "type", "category", "program_name", "degree", "duration_years"].filter((c) => !header.includes(c));
  if (missing.length) throw badRequest(`Missing columns: ${missing.join(", ")}`, { expected: IMPORT_COLUMNS });
  if (rows.length > 2001) throw badRequest("Import at most 2,000 rows at a time.");

  let created = 0;
  let updated = 0;
  const seen = new Set<string>();
  const colleges = await db.college.findMany({ select: { id: true, slug: true, name: true, city: true } });

  for (let i = 1; i < rows.length; i++) {
    const line = i + 1;
    const obj = Object.fromEntries(header.map((h, j) => [h, rows[i][j] ?? ""]));
    const parsed = importRowSchema.safeParse(obj);
    if (!parsed.success) {
      errors.push({ row: line, message: parsed.error.issues.map((x) => `${x.path.join(".")}: ${x.message}`).join("; ") });
      continue;
    }
    const r = parsed.data;
    const dupKey = `${norm(r.college_name)}|${norm(r.city)}|${norm(r.degree)}|${norm(r.program_name)}`;
    if (seen.has(dupKey)) {
      errors.push({ row: line, message: "Duplicate of an earlier row in this file" });
      continue;
    }
    seen.add(dupKey);
    if (r.total_fee && r.annual_fee && r.annual_fee > r.total_fee) {
      errors.push({ row: line, message: "annual_fee is larger than total_fee" });
      continue;
    }
    if (dryRun) continue;

    try {
      await db.$transaction(async (tx) => {
        let sourceId: string | null = null;
        if (r.source_url) {
          const src = await tx.dataSource.upsert({
            where: { url_kind: { url: r.source_url, kind: "OFFICIAL_INSTITUTION" } },
            update: {},
            create: { url: r.source_url, kind: "OFFICIAL_INSTITUTION", name: r.source_name ?? new URL(r.source_url).hostname, retrievedAt: new Date() },
          });
          sourceId = src.id;
        }
        let college =
          (r.college_slug && colleges.find((c) => c.slug === r.college_slug)) ||
          colleges.find((c) => norm(c.name) === norm(r.college_name) && norm(c.city) === norm(r.city));
        if (!college) {
          let slug = r.college_slug ?? slugify(`${r.college_name} ${r.city}`).slice(0, 80);
          if (colleges.some((c) => c.slug === slug)) slug = `${slug}-${Date.now().toString(36)}`;
          const c = await tx.college.create({
            data: { slug, name: r.college_name, city: r.city, state: r.state, type: r.type, category: r.category, website: r.website, sourceId },
            select: { id: true, slug: true, name: true, city: true },
          });
          colleges.push(c);
          college = c;
          await tx.auditLog.create({ data: { actorId, action: "import.college.create", entityType: "College", entityId: c.id, changes: { row: line } } });
        }
        const existing = await tx.program.findMany({ where: { collegeId: college.id }, select: { id: true, name: true, degree: true } });
        const match = existing.find((p) => norm(p.degree) === norm(r.degree) && norm(p.name) === norm(r.program_name));
        const cls = classifyDegree(r.degree, r.category as Stream);
        const programData = {
          durationYears: r.duration_years,
          totalFee: r.total_fee ?? null,
          annualFee: r.annual_fee ?? null,
          feeAcademicYear: r.fee_academic_year ?? null,
          feeStatus: "UNVERIFIED" as const,
          feeSourceId: r.total_fee || r.annual_fee ? sourceId : null,
          sourceId,
        };
        if (match) {
          await tx.program.update({ where: { id: match.id }, data: programData });
          await tx.auditLog.create({ data: { actorId, action: "import.program.update", entityType: "Program", entityId: match.id, changes: { row: line, ...programData } } });
          updated++;
        } else {
          const p = await tx.program.create({
            data: { ...programData, collegeId: college.id, name: r.program_name, degree: r.degree, level: cls.level, stream: cls.stream, specialization: normalizeSpecialization(r.program_name) },
          });
          await tx.auditLog.create({ data: { actorId, action: "import.program.create", entityType: "Program", entityId: p.id, changes: { row: line } } });
          created++;
        }
      });
    } catch (err) {
      errors.push({ row: line, message: err instanceof Error ? err.message.split("\n").pop()! : "Database error" });
    }
  }

  const total = rows.length - 1;
  const failed = errors.length;
  const status: ImportOutcome["status"] = failed === 0 ? "COMPLETED" : failed === total ? "FAILED" : "PARTIAL";
  const job = await db.importJob.create({
    data: { actorId, kind: dryRun ? "programs-csv-dry-run" : "programs-csv", filename, status, totalRows: total, created, updated, failed, errors: errors.slice(0, 500) },
  });
  if (!dryRun) resetVocabularyCache();
  return { jobId: job.id, status, totalRows: total, created, updated, failed, errors };
}
