// Student-owned data. Every function takes the user id from the server session; ids from
// the client are only ever used together with that user id, so users cannot reach each other's data.
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { notFound, badRequest } from "@/server/http";
import { COLLEGE_TYPES, LEVELS, STREAMS } from "@/lib/taxonomy";
import { examResultSchema } from "./recommendations";

export const profileSchema = z.object({
  streams: z.array(z.enum(STREAMS)).max(10).default([]),
  degreeLevel: z.enum(LEVELS).nullish(),
  interests: z.array(z.string().trim().min(1).max(60)).max(10).default([]),
  preferredStates: z.array(z.string().trim().min(1).max(60)).max(36).default([]),
  maxAnnualBudget: z.number().int().positive().max(1e8).nullish(),
  class12Percent: z.number().min(0).max(100).nullish(),
  class12Subjects: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
  graduationPercent: z.number().min(0).max(100).nullish(),
  examScores: z.array(examResultSchema).max(10).default([]),
  weights: z.record(z.enum(["course", "budget", "location", "eligibility", "type", "ranking"]), z.number().min(0).max(5)).optional(),
  collegeTypes: z.array(z.enum(COLLEGE_TYPES)).optional(), // accepted for forward compatibility; not stored
});
export type ProfileInput = z.infer<typeof profileSchema>;

export async function getProfile(userId: string) {
  return db.studentProfile.findUnique({ where: { userId } });
}

export async function saveProfile(userId: string, input: ProfileInput) {
  const { collegeTypes: _ignored, ...data } = input;
  void _ignored;
  const row = {
    ...data,
    degreeLevel: data.degreeLevel ?? null,
    maxAnnualBudget: data.maxAnnualBudget ?? null,
    class12Percent: data.class12Percent ?? null,
    graduationPercent: data.graduationPercent ?? null,
    examScores: data.examScores as Prisma.InputJsonValue,
    weights: (data.weights ?? undefined) as Prisma.InputJsonValue | undefined,
  };
  return db.studentProfile.upsert({ where: { userId }, update: row, create: { userId, ...row } });
}

// ── Shortlist
export const SHORTLIST_STATUSES = ["CONSIDERING", "SHORTLISTED", "APPLYING", "APPLIED", "DROPPED"] as const;
export const shortlistAddSchema = z.object({ collegeId: z.string().min(1).max(40) });
export const shortlistUpdateSchema = z.object({
  status: z.enum(SHORTLIST_STATUSES).optional(),
  note: z.string().max(1000).nullish(),
});

export function listShortlist(userId: string) {
  return db.savedCollege.findMany({
    where: { userId },
    orderBy: [{ updatedAt: "desc" }],
    include: {
      college: {
        select: {
          id: true, slug: true, name: true, shortName: true, city: true, state: true, type: true, website: true,
          rankings: { where: { status: "VERIFIED", body: "NIRF" }, orderBy: { year: "desc" }, take: 2 },
        },
      },
    },
  });
}

export async function addToShortlist(userId: string, collegeId: string) {
  const college = await db.college.findUnique({ where: { id: collegeId }, select: { id: true } });
  if (!college) throw notFound("College");
  return db.savedCollege.upsert({ where: { userId_collegeId: { userId, collegeId } }, update: {}, create: { userId, collegeId } });
}

export async function updateShortlist(userId: string, collegeId: string, data: z.infer<typeof shortlistUpdateSchema>) {
  const r = await db.savedCollege.updateMany({ where: { userId, collegeId }, data });
  if (r.count === 0) throw notFound("Shortlist entry");
}

export async function removeFromShortlist(userId: string, collegeId: string) {
  await db.savedCollege.deleteMany({ where: { userId, collegeId } });
}

// ── Saved comparisons
export const comparisonSchema = z.object({
  collegeIds: z.array(z.string().min(1).max(40)).min(2).max(4),
  title: z.string().trim().max(120).optional(),
});

export async function saveComparison(userId: string, input: z.infer<typeof comparisonSchema>) {
  const ids = [...new Set(input.collegeIds)];
  if (ids.length < 2) throw badRequest("Choose at least two different colleges.");
  const found = await db.college.findMany({ where: { id: { in: ids } }, select: { id: true, shortName: true, name: true } });
  if (found.length !== ids.length) throw notFound("One or more colleges");
  const title = input.title || ids.map((id) => { const c = found.find((f) => f.id === id)!; return c.shortName ?? c.name; }).join(" vs ");
  return db.savedComparison.create({
    data: { userId, title, items: { create: ids.map((collegeId, position) => ({ collegeId, position })) } },
    include: { items: true },
  });
}

export function listComparisons(userId: string) {
  return db.savedComparison.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    include: { items: { orderBy: { position: "asc" }, include: { college: { select: { id: true, slug: true, name: true, shortName: true } } } } },
  });
}

export async function deleteComparison(userId: string, id: string) {
  await db.savedComparison.deleteMany({ where: { id, userId } });
}

// ── History
export async function recordSearch(userId: string, query: string, filters: Record<string, unknown>, resultCount: number) {
  // Collapse consecutive duplicates
  const last = await db.searchHistory.findFirst({ where: { userId }, orderBy: { createdAt: "desc" } });
  if (last && last.query === query && JSON.stringify(last.filters) === JSON.stringify(filters)) return;
  await db.searchHistory.create({ data: { userId, query, filters: filters as Prisma.InputJsonValue, resultCount } });
}

export async function recordView(userId: string, collegeId: string) {
  await db.recentView.upsert({ where: { userId_collegeId: { userId, collegeId } }, update: { viewedAt: new Date() }, create: { userId, collegeId } });
}

export function recentSearches(userId: string, take = 10) {
  return db.searchHistory.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take });
}

export function recentViews(userId: string, take = 8) {
  return db.recentView.findMany({
    where: { userId },
    orderBy: { viewedAt: "desc" },
    take,
    include: { college: { select: { id: true, slug: true, name: true, shortName: true, city: true, state: true } } },
  });
}

export async function clearHistory(userId: string, kind: "searches" | "views" | "conversations" | "all") {
  await db.$transaction([
    ...(kind === "searches" || kind === "all" ? [db.searchHistory.deleteMany({ where: { userId } })] : []),
    ...(kind === "views" || kind === "all" ? [db.recentView.deleteMany({ where: { userId } })] : []),
    ...(kind === "conversations" || kind === "all" ? [db.conversation.deleteMany({ where: { userId } })] : []),
  ]);
}

/** Full export of a student's own data (data portability). */
export async function exportUserData(userId: string) {
  const [user, profile, shortlist, comparisons, searches, views, conversations, reports] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { id: true, email: true, name: true, role: true, createdAt: true } }),
    db.studentProfile.findUnique({ where: { userId } }),
    db.savedCollege.findMany({ where: { userId }, include: { college: { select: { name: true, slug: true } } } }),
    listComparisons(userId),
    db.searchHistory.findMany({ where: { userId } }),
    db.recentView.findMany({ where: { userId } }),
    db.conversation.findMany({ where: { userId }, include: { messages: true } }),
    db.dataReport.findMany({ where: { reporterId: userId } }),
  ]);
  return { exportedAt: new Date().toISOString(), user, profile, shortlist, comparisons, searches, views, conversations, reports };
}

/** Deletes the account and everything owned by it (cascades in the schema). Reports are kept, anonymised. */
export async function deleteAccount(userId: string) {
  await db.user.delete({ where: { id: userId } });
}

/** Academic record stored in the profile, in the shape the eligibility engine reads. */
export function academicsFromProfile(p: Awaited<ReturnType<typeof getProfile>>): import("@/server/domain/eligibility").StudentAcademics | null {
  if (!p) return null;
  const exams = Array.isArray(p.examScores) ? (p.examScores as z.infer<typeof examResultSchema>[]) : [];
  return { class12Percent: p.class12Percent, class12Subjects: p.class12Subjects, graduationPercent: p.graduationPercent, exams };
}
