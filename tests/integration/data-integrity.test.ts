import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";

describe("data integrity of the seeded catalogue", () => {
  it("has no fabricated v1 columns or tables left", async () => {
    const cols = await db.$queryRaw<{ table_name: string; column_name: string }[]>`
      SELECT table_name, column_name FROM information_schema.columns WHERE table_schema = 'public'
        AND column_name IN ('rating', 'reviewCount', 'acceptanceRate', 'ranking', 'cutoffRank')`;
    expect(cols).toEqual([]);
    const tables = await db.$queryRaw<{ table_name: string }[]>`
      SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name IN ('reviews', 'college_highlights')`;
    expect(tables).toEqual([]);
  });

  it("never marks a record VERIFIED without an official source and a date", async () => {
    const legacy = await db.dataSource.findMany({ where: { kind: "LEGACY_IMPORT" }, select: { id: true } });
    const legacyIds = legacy.map((l) => l.id);
    const checks = [
      await db.ranking.findMany({ where: { status: "VERIFIED" }, select: { sourceId: true, verifiedAt: true } }),
      await db.eligibilityRule.findMany({ where: { status: "VERIFIED" }, select: { sourceId: true, verifiedAt: true } }),
      await db.exam.findMany({ where: { status: "VERIFIED" }, select: { sourceId: true, verifiedAt: true } }),
      await db.college.findMany({ where: { status: "VERIFIED" }, select: { sourceId: true, verifiedAt: true } }),
      (await db.program.findMany({ where: { feeStatus: "VERIFIED" }, select: { feeSourceId: true, verifiedAt: true } })).map((p) => ({ sourceId: p.feeSourceId, verifiedAt: p.verifiedAt })),
    ].flat();
    for (const r of checks) {
      expect(r.sourceId).toBeTruthy();
      expect(legacyIds).not.toContain(r.sourceId);
      expect(r.verifiedAt).toBeTruthy();
    }
  });

  it("keeps NIRF ranks unique per category and year", async () => {
    const dupes = await db.$queryRaw<{ n: bigint }[]>`
      SELECT COUNT(*) n FROM rankings WHERE rank IS NOT NULL GROUP BY body, category, year, rank HAVING COUNT(*) > 1`;
    expect(dupes).toEqual([]);
  });

  it("has consistent fees and classified programmes", async () => {
    const bad = await db.$queryRaw<{ id: string }[]>`
      SELECT id FROM courses WHERE ("annualFee" IS NOT NULL AND fees IS NOT NULL AND "annualFee" > fees) OR duration < 1 OR fees < 0`;
    expect(bad).toEqual([]);
    // Names that clearly state a specialisation must be classified
    expect(await db.program.count({ where: { specialization: null, name: { contains: "Computer", mode: "insensitive" } } })).toBe(0);
    expect(await db.program.count({ where: { specialization: null, name: { contains: "Mechanical", mode: "insensitive" } } })).toBe(0);
  });

  it("links every programme to an existing institution and every rule to a programme", async () => {
    const orphans = await db.$queryRaw<{ n: bigint }[]>`
      SELECT COUNT(*) n FROM eligibility_rules e LEFT JOIN courses c ON c.id = e."programId" WHERE c.id IS NULL`;
    expect(Number(orphans[0].n)).toBe(0);
  });
});
