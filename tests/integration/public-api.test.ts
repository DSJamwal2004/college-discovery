import { beforeEach, describe, expect, it } from "vitest";
import { as, req, read, params, resetVolatile } from "./helpers";
import { GET as health } from "@/app/api/health/route";
import { GET as search } from "@/app/api/colleges/route";
import { GET as getCollege } from "@/app/api/colleges/[slug]/route";
import { GET as suggest } from "@/app/api/suggest/route";
import { GET as compare } from "@/app/api/compare/route";
import { GET as courses } from "@/app/api/courses/route";
import { GET as course } from "@/app/api/courses/[key]/route";
import { GET as exams } from "@/app/api/exams/route";
import { GET as exam } from "@/app/api/exams/[slug]/route";
import { db } from "@/lib/db";
import { POST as recommend } from "@/app/api/recommendations/route";

type Hit = { slug: string; state: string; minAnnualFee: number | null; nirf: { rank: number; category: string } | null };

beforeEach(async () => {
  as(null);
  await resetVolatile();
});

describe("public discovery API (no account needed)", () => {
  it("reports health with the database up", async () => {
    const r = await health();
    expect(r.status).toBe(200);
    expect((await r.json()).database).toBe("ok");
  });

  it("filters by stream, state and annual budget, and every hit respects the budget", async () => {
    const { status, body } = await read(await search(req("/api/colleges?stream=ENGINEERING&state=Tamil+Nadu,Maharashtra&maxAnnualFee=300000&limit=50")));
    expect(status).toBe(200);
    expect(body.data.length).toBeGreaterThan(0);
    for (const h of body.data as Hit[]) {
      expect(["Tamil Nadu", "Maharashtra"]).toContain(h.state);
      expect(h.minAnnualFee).not.toBeNull();
      expect(h.minAnnualFee!).toBeLessThanOrEqual(300000);
    }
    expect(body.meta.total).toBe(body.data.length);
    expect(body.meta.facets.stream).toBeTypeOf("object");
  });

  it("finds institutions by entrance exam", async () => {
    const { body } = await read(await search(req("/api/colleges?exam=cat&limit=50")));
    const slugs = (body.data as Hit[]).map((h) => h.slug);
    expect(slugs).toEqual(expect.arrayContaining(["iim-ahmedabad", "iim-bangalore"]));
    expect(slugs).not.toContain("iit-bombay");
  });

  it("tolerates typos in names", async () => {
    const { body } = await read(await search(req("/api/colleges?q=iit+bombai")));
    expect((body.data as Hit[])[0].slug).toBe("iit-bombay");
  });

  it("orders by NIRF rank within one category and puts unranked last", async () => {
    const { body } = await read(await search(req("/api/colleges?stream=ENGINEERING&sort=ranking&limit=50")));
    const hits = body.data as Hit[];
    const ranked = hits.filter((h) => h.nirf);
    expect(new Set(ranked.map((h) => h.nirf!.category))).toEqual(new Set(["Engineering"]));
    const ranks = ranked.map((h) => h.nirf!.rank);
    expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
    const firstUnranked = hits.findIndex((h) => !h.nirf);
    if (firstUnranked >= 0) expect(hits.slice(firstUnranked).every((h) => !h.nirf)).toBe(true);
  });

  it("paginates without overlap", async () => {
    const a = await read(await search(req("/api/colleges?limit=5&page=1&sort=name")));
    const b = await read(await search(req("/api/colleges?limit=5&page=2&sort=name")));
    const sa = (a.body.data as Hit[]).map((h) => h.slug);
    const sb = (b.body.data as Hit[]).map((h) => h.slug);
    expect(sa).toHaveLength(5);
    expect(sa.filter((s) => sb.includes(s))).toEqual([]);
    expect(a.body.meta.totalPages).toBe(Math.ceil((await db.college.count()) / 5));
  });

  it("rejects invalid parameters with a 400 envelope", async () => {
    const { status, body } = await read(await search(req("/api/colleges?stream=ASTROLOGY")));
    expect(status).toBe(400);
    expect(body.error.code).toBe("validation_failed");
  });

  it("treats SQL-looking input as plain text", async () => {
    const { status } = await read(await search(req(`/api/colleges?q=${encodeURIComponent("'; DROP TABLE colleges; --")}`)));
    expect(status).toBe(200);
    const again = await read(await search(req("/api/colleges?limit=1")));
    expect(again.body.meta.total).toBe(await db.college.count());
  });

  it("suggests colleges, cities and exams", async () => {
    const { body } = await read(await suggest(req("/api/suggest?q=vello")));
    expect(body.data.some((s: { label: string }) => /Vellore/.test(s.label))).toBe(true);
  });

  it("returns a full profile with provenance, and 404 for unknown slugs", async () => {
    const { body } = await read(await getCollege(req("/api/colleges/iit-bombay"), params({ slug: "iit-bombay" })));
    expect(body.data.rankings.some((r: { status: string; source: unknown; rank: number }) => r.status === "VERIFIED" && r.source && r.rank === 3)).toBe(true);
    expect(body.data).not.toHaveProperty("rating");
    const missing = await getCollege(req("/api/colleges/nope"), params({ slug: "nope" }));
    expect(missing.status).toBe(404);
  });

  it("compares 2–4 colleges in the requested order and refuses more", async () => {
    const { body } = await read(await compare(req("/api/compare?ids=iit-delhi,bits-pilani")));
    expect(body.data.map((c: { slug: string }) => c.slug)).toEqual(["iit-delhi", "bits-pilani"]);
    const tooMany = await compare(req("/api/compare?ids=a,b,c,d,e"));
    expect(tooMany.status).toBe(400);
  });

  it("lists courses and exams independent of a college", async () => {
    const cs = await read(await courses(req("/"), undefined));
    const cse = cs.body.data.find((c: { key: string }) => c.key === "computer science");
    expect(cse.colleges).toBeGreaterThan(5);
    const one = await read(await course(req("/api/courses/computer%20science"), params({ key: "computer science" })));
    expect(one.body.data.programs.length).toBeGreaterThan(5);
    const ex = await read(await exams(req("/"), undefined));
    expect(ex.body.data.length).toBe(13);
    const cat = await read(await exam(req("/api/exams/cat"), params({ slug: "cat" })));
    expect(cat.body.data.status).toBe("VERIFIED");
    expect(cat.body.data.source.url).toMatch(/iimcat\.ac\.in/);
  });

  it("recommends with explanations and never reports unknown factors as scored", async () => {
    const { status, body } = await read(
      await recommend(req("/api/recommendations", { method: "POST", json: { preferences: { streams: ["ENGINEERING"], interests: ["computer science"], maxAnnualBudget: 250000 }, academics: { class12Percent: 85, class12Subjects: ["Physics", "Chemistry", "Mathematics"] } } })),
    );
    expect(status).toBe(200);
    expect(body.data.length).toBeGreaterThan(0);
    for (const r of body.data) {
      expect(r.score).toBeGreaterThanOrEqual(0);
      expect(r.score).toBeLessThanOrEqual(100);
      expect(r.reasons.length + r.tradeoffs.length + r.unknowns.length).toBeGreaterThan(0);
      expect(r.coverage).toBeGreaterThan(0);
      expect(r.coverage).toBeLessThanOrEqual(1);
      expect(r).not.toHaveProperty("admissionProbability");
    }
    // IIT eligibility includes a verified JEE Advanced requirement the student has not supplied
    const iit = body.data.find((r: { college: { slug: string } }) => r.college.slug === "iit-bombay");
    if (iit) expect(iit.programs[0].eligibility.overall).not.toBe("MEETS");
  });
});
