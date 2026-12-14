// Idempotent data sync. Safe to run repeatedly.
//
//  * Never deletes users or student data.
//  * Creates legacy institutions only if missing (admin edits are never overwritten).
//  * Upserts reference data (sources, exams, links, eligibility rules, NIRF rankings).
//  * Refuses to run against a non-local database unless ALLOW_REMOTE_SEED=1.

import { PrismaClient, type CollegeCategory, type CollegeType, type VerificationStatus } from "@prisma/client";
import bcrypt from "bcryptjs";
import legacy from "./data/legacy-institutions.json";
import { ELIGIBILITY, EXAMS, IDENTITY_CORRECTIONS, PROGRAM_EXAMS, RANKINGS, RETRIEVED, SOURCES } from "./data/reference";
import { classifyDegree, normalizeSpecialization, type Stream } from "../src/lib/taxonomy";

const prisma = new PrismaClient();
const LEGACY_SOURCE = "legacy-seed";

function isLocal(url: string | undefined) {
  if (!url) return false;
  try {
    const host = new URL(url).hostname;
    return host === "localhost" || host === "127.0.0.1" || host === "::1";
  } catch {
    return false;
  }
}

async function main() {
  const url = process.env.DATABASE_URL;
  const local = isLocal(url);
  if (!local && process.env.ALLOW_REMOTE_SEED !== "1") {
    throw new Error("Refusing to seed a non-local database. Set ALLOW_REMOTE_SEED=1 after taking a backup (npm run db:backup).");
  }

  // 1. Sources
  await prisma.dataSource.upsert({
    where: { id: LEGACY_SOURCE },
    update: {},
    create: {
      id: LEGACY_SOURCE,
      name: "Legacy seed file (unknown provenance)",
      url: "urn:admitiq:legacy-seed",
      kind: "LEGACY_IMPORT",
      retrievedAt: RETRIEVED,
      notes: "Values from the original prisma/seed.ts. No citations were recorded; treat as unverified.",
    },
  });
  for (const s of Object.values(SOURCES)) {
    const data = { name: s.name, publisher: s.publisher, url: s.url, kind: s.kind, retrievedAt: RETRIEVED };
    await prisma.dataSource.upsert({ where: { id: s.id }, update: data, create: { id: s.id, ...data } });
  }

  // 2. Institutions (create-only)
  let created = 0;
  for (const c of legacy) {
    const exists = await prisma.college.findUnique({ where: { slug: c.slug }, select: { id: true } });
    if (exists) continue;
    created++;
    await prisma.college.create({
      data: {
        slug: c.slug,
        name: c.name,
        shortName: c.shortName,
        description: c.description,
        city: c.city,
        state: c.state,
        type: c.type as CollegeType,
        category: c.category as CollegeCategory,
        established: c.established,
        affiliation: c.affiliation,
        website: c.website,
        sourceId: LEGACY_SOURCE,
        programs: {
          create: c.programs.map((p) => {
            const { level, stream } = classifyDegree(p.degree, c.category as Stream);
            return {
              name: p.name,
              degree: p.degree,
              level,
              stream,
              specialization: normalizeSpecialization(p.name),
              durationYears: p.durationYears,
              totalSeats: p.totalSeats,
              totalFee: p.totalFee,
              feeSourceId: p.totalFee != null ? LEGACY_SOURCE : null,
              sourceId: LEGACY_SOURCE,
            };
          }),
        },
        placementStats: { create: c.placements.map((p) => ({ ...p, sourceId: LEGACY_SOURCE })) },
        facilities: { create: c.facilities.map((name) => ({ name })) },
        accreditations: c.naacGrade
          ? { create: [{ body: "NAAC", grade: c.naacGrade, scope: "Institution", sourceId: LEGACY_SOURCE }] }
          : undefined,
      },
    });
  }

  // 3. Identity corrections (only while the legacy value is still present)
  for (const fix of IDENTITY_CORRECTIONS) {
    await prisma.college.updateMany({ where: { slug: fix.college, [fix.field]: fix.from }, data: { [fix.field]: fix.to } });
  }

  // 4. Normalise programme specialisations that came from the legacy migration
  const programs = await prisma.program.findMany({ where: { status: { not: "VERIFIED" } }, select: { id: true, name: true, specialization: true } });
  for (const p of programs) {
    const spec = normalizeSpecialization(p.name);
    if (spec !== p.specialization) await prisma.program.update({ where: { id: p.id }, data: { specialization: spec } });
  }

  // 5. Exams
  for (const e of EXAMS) {
    const data = {
      name: e.name,
      shortName: e.shortName,
      conductingBody: e.conductingBody,
      website: e.website,
      level: e.level,
      streams: e.streams as CollegeCategory[],
      scoreType: e.scoreType,
      description: e.description,
      status: e.status as VerificationStatus,
      sourceId: e.sourceId ?? null,
      verifiedAt: e.status === "VERIFIED" ? RETRIEVED : null,
    };
    await prisma.exam.upsert({ where: { slug: e.slug }, update: data, create: { slug: e.slug, ...data } });
  }
  const examId = new Map((await prisma.exam.findMany({ select: { id: true, slug: true } })).map((e) => [e.slug, e.id]));

  const programsFor = async (slug: string, match: RegExp) => {
    const college = await prisma.college.findUnique({ where: { slug }, include: { programs: true } });
    return college ? college.programs.filter((p) => match.test(p.degree)) : [];
  };

  // 6. Programme ↔ exam links
  for (const link of PROGRAM_EXAMS) {
    const exam = examId.get(link.exam);
    if (!exam) continue;
    for (const p of await programsFor(link.college, link.match)) {
      const data = { notes: link.notes ?? null, status: link.status as VerificationStatus, sourceId: link.sourceId ?? null };
      await prisma.programExam.upsert({
        where: { programId_examId: { programId: p.id, examId: exam } },
        update: data,
        create: { programId: p.id, examId: exam, ...data },
      });
    }
  }

  // 7. Eligibility rules (deterministic ids so reruns update in place)
  for (const rule of ELIGIBILITY) {
    for (const slug of rule.colleges) {
      for (const p of await programsFor(slug, rule.match)) {
        const id = `elig_${rule.key}_${p.id}`;
        const data = {
          programId: p.id,
          qualification: rule.qualification,
          minPercent: rule.minPercent ?? null,
          requiredSubjects: rule.requiredSubjects ?? [],
          examId: rule.exam ? examId.get(rule.exam) ?? null : null,
          minExamPercentile: rule.minExamPercentile ?? null,
          maxExamRank: rule.maxExamRank ?? null,
          notes: rule.notes ?? null,
          academicYear: rule.academicYear ?? null,
          status: rule.status as VerificationStatus,
          sourceId: rule.sourceId ?? null,
          verifiedAt: rule.status === "VERIFIED" ? RETRIEVED : null,
        };
        await prisma.eligibilityRule.upsert({ where: { id }, update: data, create: { id, ...data } });
      }
    }
  }

  // 8. NIRF rankings
  for (const r of RANKINGS) {
    const college = await prisma.college.findUnique({ where: { slug: r.college }, select: { id: true } });
    if (!college) continue;
    const sourceId = r.category === "Engineering" ? SOURCES.nirfEngineering2025.id : SOURCES.nirfManagement2025.id;
    const data = { rank: r.rank, status: "VERIFIED" as const, sourceId, verifiedAt: RETRIEVED };
    await prisma.ranking.upsert({
      where: { collegeId_body_category_year: { collegeId: college.id, body: "NIRF", category: r.category, year: 2025 } },
      update: data,
      create: { collegeId: college.id, body: "NIRF", category: r.category, year: 2025, ...data },
    });
  }

  // 9. Accounts. An admin is created only from explicit environment variables.
  if (process.env.SEED_ADMIN_EMAIL && process.env.SEED_ADMIN_PASSWORD) {
    const email = process.env.SEED_ADMIN_EMAIL.toLowerCase();
    if (process.env.SEED_ADMIN_PASSWORD.length < 12) throw new Error("SEED_ADMIN_PASSWORD must be at least 12 characters");
    const password = await bcrypt.hash(process.env.SEED_ADMIN_PASSWORD, 12);
    await prisma.user.upsert({ where: { email }, update: { role: "ADMIN" }, create: { email, name: "Administrator", password, role: "ADMIN" } });
  }
  if (local) {
    const password = await bcrypt.hash("demo1234", 12);
    await prisma.user.upsert({ where: { email: "demo@example.com" }, update: {}, create: { email: "demo@example.com", name: "Demo Student", password } });
  }

  const counts = await Promise.all([
    prisma.college.count(),
    prisma.program.count(),
    prisma.exam.count(),
    prisma.eligibilityRule.count(),
    prisma.ranking.count(),
  ]);
  console.log(`Seed complete: ${created} institutions created; totals colleges=${counts[0]} programmes=${counts[1]} exams=${counts[2]} rules=${counts[3]} rankings=${counts[4]}`);
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
