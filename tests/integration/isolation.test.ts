import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { as, req, read, params, makeUser, resetVolatile, collegeBySlug } from "./helpers";
import { db } from "@/lib/db";
import { POST as register } from "@/app/api/auth/register/route";
import { GET as listShort, POST as addShort } from "@/app/api/me/shortlist/route";
import { PATCH as patchShort, DELETE as delShort } from "@/app/api/me/shortlist/[collegeId]/route";
import { GET as listCmp, POST as saveCmp } from "@/app/api/me/comparisons/route";
import { DELETE as delCmp } from "@/app/api/me/comparisons/[id]/route";
import { GET as getProfile, PUT as putProfile } from "@/app/api/me/profile/route";
import { GET as exportData } from "@/app/api/me/export/route";
import { DELETE as deleteMe } from "@/app/api/me/route";
import { GET as history } from "@/app/api/me/history/route";
import { GET as search } from "@/app/api/colleges/route";

let alice: { id: string }, bob: { id: string };
let iitb: string, iitd: string;

beforeAll(async () => {
  alice = await makeUser("alice@test.local");
  bob = await makeUser("bob@test.local");
  iitb = (await collegeBySlug("iit-bombay")).id;
  iitd = (await collegeBySlug("iit-delhi")).id;
});
beforeEach(resetVolatile);

describe("authentication boundaries", () => {
  it("student endpoints require a session", async () => {
    as(null);
    for (const r of [await listShort(req("/"), undefined), await listCmp(req("/"), undefined), await getProfile(req("/"), undefined), await exportData(req("/"), undefined), await history(req("/"), undefined)]) {
      expect(r.status).toBe(401);
    }
  });

  it("registers with validation, refuses duplicates, and stores only a hash", async () => {
    await db.user.deleteMany({ where: { email: "new@test.local" } });
    const bad = await read(await register(req("/api/auth/register", { method: "POST", json: { name: "N", email: "nope", password: "x" } })));
    expect(bad.status).toBe(400);
    const ok = await read(await register(req("/api/auth/register", { method: "POST", json: { name: "New", email: "NEW@test.local", password: "long-enough-1" } })));
    expect(ok.status).toBe(201);
    expect(ok.body.data).not.toHaveProperty("password");
    const row = await db.user.findUniqueOrThrow({ where: { email: "new@test.local" } });
    expect(row.password).toMatch(/^\$2[aby]\$12\$/);
    expect(row.role).toBe("STUDENT");
    const dup = await register(req("/api/auth/register", { method: "POST", json: { name: "New", email: "new@test.local", password: "long-enough-1" } }));
    expect(dup.status).toBe(409);
  });

  it("cannot self-assign the admin role at registration", async () => {
    await db.user.deleteMany({ where: { email: "sneaky@test.local" } });
    await register(req("/api/auth/register", { method: "POST", json: { name: "Sneaky", email: "sneaky@test.local", password: "long-enough-1", role: "ADMIN" } }));
    expect((await db.user.findUniqueOrThrow({ where: { email: "sneaky@test.local" } })).role).toBe("STUDENT");
  });

  it("rate-limits registration", async () => {
    const codes: number[] = [];
    for (let i = 0; i < 7; i++) {
      const r = await register(req("/api/auth/register", { method: "POST", ip: "10.9.9.9", json: { name: "x", email: "bad", password: "x" } }));
      codes.push(r.status);
    }
    expect(codes.slice(0, 5).every((c) => c === 400)).toBe(true);
    expect(codes.at(-1)).toBe(429);
  });
});

describe("cross-user isolation", () => {
  it("keeps shortlists private and refuses edits to another user's entries", async () => {
    as(alice.id);
    expect((await addShort(req("/api/me/shortlist", { method: "POST", json: { collegeId: iitb } }))).status).toBe(201);
    await patchShort(req("", { method: "PATCH", json: { status: "APPLYING", note: "deadline in May" } }), params({ collegeId: iitb }));

    as(bob.id);
    const bobs = await read(await listShort(req("/"), undefined));
    expect(bobs.body.data).toEqual([]);
    expect((await patchShort(req("", { method: "PATCH", json: { status: "DROPPED" } }), params({ collegeId: iitb }))).status).toBe(404);
    await delShort(req("", { method: "DELETE" }), params({ collegeId: iitb }));

    as(alice.id);
    const mine = await read(await listShort(req("/"), undefined));
    expect(mine.body.data).toHaveLength(1);
    expect(mine.body.data[0]).toMatchObject({ status: "APPLYING", note: "deadline in May" });
  });

  it("rejects shortlisting a college that does not exist", async () => {
    as(alice.id);
    expect((await addShort(req("/api/me/shortlist", { method: "POST", json: { collegeId: "does-not-exist" } }))).status).toBe(404);
  });

  it("keeps saved comparisons private", async () => {
    as(alice.id);
    const saved = await read(await saveCmp(req("/api/me/comparisons", { method: "POST", json: { collegeIds: [iitb, iitd] } })));
    expect(saved.status).toBe(201);
    as(bob.id);
    expect((await read(await listCmp(req("/"), undefined))).body.data).toEqual([]);
    await delCmp(req("", { method: "DELETE" }), params({ id: saved.body.data.id }));
    as(alice.id);
    expect((await read(await listCmp(req("/"), undefined))).body.data.map((c: { id: string }) => c.id)).toContain(saved.body.data.id);
  });

  it("records history only for the signed-in user and only when asked", async () => {
    as(bob.id);
    await search(req("/api/colleges?stream=MANAGEMENT&record=1"));
    await search(req("/api/colleges?stream=LAW"));
    const h = await read(await history(req("/"), undefined));
    expect(h.body.data.searches).toHaveLength(1);
    as(alice.id);
    expect((await read(await history(req("/"), undefined))).body.data.searches.every((s: { userId: string }) => s.userId === alice.id)).toBe(true);
  });

  it("saves a validated profile and exports only the owner's data", async () => {
    as(alice.id);
    const bad = await putProfile(req("/api/me/profile", { method: "PUT", json: { class12Percent: 140 } }));
    expect(bad.status).toBe(400);
    const ok = await putProfile(req("/api/me/profile", { method: "PUT", json: { streams: ["ENGINEERING"], class12Percent: 88, examScores: [{ exam: "jee-main", percentile: 97.5 }] } }));
    expect(ok.status).toBe(200);
    const exp = await exportData(req("/"), undefined);
    const data = await exp.json();
    expect(data.user.email).toBe("alice@test.local");
    expect(data.user).not.toHaveProperty("password");
    expect(data.shortlist.every((s: { userId: string }) => s.userId === alice.id)).toBe(true);
    expect(JSON.stringify(data)).not.toContain("bob@test.local");
  });

  it("deletes an account only with the right confirmation, cascading owned data", async () => {
    const tmp = await makeUser("leaving@test.local");
    as(tmp.id);
    await addShort(req("/api/me/shortlist", { method: "POST", json: { collegeId: iitd } }));
    expect((await deleteMe(req("/api/me", { method: "DELETE", json: { confirmEmail: "wrong@test.local" } }))).status).toBe(400);
    expect((await deleteMe(req("/api/me", { method: "DELETE", json: { confirmEmail: "leaving@test.local" } }))).status).toBe(200);
    expect(await db.user.findUnique({ where: { id: tmp.id } })).toBeNull();
    expect(await db.savedCollege.count({ where: { userId: tmp.id } })).toBe(0);
    expect(await db.college.count({ where: { id: iitd } })).toBe(1);
  });
});
