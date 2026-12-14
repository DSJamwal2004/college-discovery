import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { as, req, read, params, makeUser, resetVolatile, collegeBySlug } from "./helpers";
import { db } from "@/lib/db";
import { GET as dash } from "@/app/api/admin/dashboard/route";
import { GET as adminColleges } from "@/app/api/admin/colleges/route";
import { PATCH as patchCollege } from "@/app/api/admin/colleges/[id]/route";
import { POST as createProgram } from "@/app/api/admin/colleges/[id]/programs/route";
import { PATCH as patchProgram, DELETE as deleteProgram } from "@/app/api/admin/programs/[id]/route";
import { POST as createSource } from "@/app/api/admin/sources/route";
import { GET as listReports } from "@/app/api/admin/reports/route";
import { PATCH as resolveReport } from "@/app/api/admin/reports/[id]/route";
import { POST as importCsv } from "@/app/api/admin/import/route";
import { GET as audit } from "@/app/api/admin/audit/route";
import { POST as report } from "@/app/api/reports/route";

let admin: { id: string }, student: { id: string }, pict: { id: string };

beforeAll(async () => {
  admin = await makeUser("admin@test.local", "ADMIN");
  student = await makeUser("student@test.local");
  pict = await collegeBySlug("pict-pune");
  // make the suite repeatable
  await db.college.deleteMany({ where: { slug: { startsWith: "test-import" } } });
  await db.importJob.deleteMany({ where: { filename: "t.csv" } });
  await db.college.update({ where: { id: pict.id }, data: { status: "UNVERIFIED", sourceId: null, website: null, verifiedAt: null } });
});
afterAll(async () => {
  await db.college.deleteMany({ where: { slug: { startsWith: "test-import" } } });
});
beforeEach(resetVolatile);

describe("admin boundary", () => {
  it("anonymous users get 401 and students get 403 on every admin endpoint", async () => {
    for (const [user, code] of [[null, 401], ["student", 403]] as const) {
      as(user === "student" ? student.id : null);
      const responses = [
        await dash(req("/"), undefined),
        await adminColleges(req("/api/admin/colleges")),
        await patchCollege(req("", { method: "PATCH", json: { name: "Hacked name" } }), params({ id: pict.id })),
        await importCsv(req("", { method: "POST", json: { csv: "x" } })),
        await audit(req("/"), undefined),
      ];
      for (const r of responses) expect(r.status).toBe(code);
    }
    expect((await collegeBySlug("pict-pune")).name).not.toBe("Hacked name");
  });

  it("loses admin access as soon as the role is revoked in the database", async () => {
    const temp = await makeUser("temp-admin@test.local", "ADMIN");
    as(temp.id);
    expect((await dash(req("/"), undefined)).status).toBe(200);
    await db.user.update({ where: { id: temp.id }, data: { role: "STUDENT" } });
    expect((await dash(req("/"), undefined)).status).toBe(403);
  });
});

describe("provenance rules on edits", () => {
  it("refuses VERIFIED without a source, or with only the legacy dataset", async () => {
    as(admin.id);
    const none = await read(await patchCollege(req("", { method: "PATCH", json: { status: "VERIFIED", sourceId: null } }), params({ id: pict.id })));
    expect(none.status).toBe(400);
    const legacy = await db.dataSource.findFirstOrThrow({ where: { kind: "LEGACY_IMPORT" } });
    const leg = await patchCollege(req("", { method: "PATCH", json: { status: "VERIFIED", sourceId: legacy.id } }), params({ id: pict.id }));
    expect(leg.status).toBe(400);
  });

  it("verifies with an official source, stamps verifiedAt and writes an audit entry", async () => {
    as(admin.id);
    const src = await read(await createSource(req("", { method: "POST", json: { name: "PICT official site", url: "https://pict.edu/", kind: "OFFICIAL_INSTITUTION", retrievedAt: "2026-12-14" } })));
    expect(src.status).toBe(201);
    const ok = await read(await patchCollege(req("", { method: "PATCH", json: { website: "https://pict.edu/", status: "VERIFIED", sourceId: src.body.data.id } }), params({ id: pict.id })));
    expect(ok.status).toBe(200);
    expect(ok.body.data.verifiedAt).toBeTruthy();
    const log = await db.auditLog.findFirst({ where: { entityId: pict.id, action: "college.update" }, orderBy: { createdAt: "desc" } });
    expect(log?.actorId).toBe(admin.id);
    expect(log?.changes).toHaveProperty("status");
  });

  it("rejects unsafe URLs", async () => {
    as(admin.id);
    const r = await patchCollege(req("", { method: "PATCH", json: { website: "javascript:alert(1)" } }), params({ id: pict.id }));
    expect(r.status).toBe(400);
  });

  it("creates programmes as unverified, and a fee edit resets a verified fee to unverified", async () => {
    as(admin.id);
    const created = await read(await createProgram(req("", { method: "POST", json: { name: "M.Tech Data Science", degree: "M.Tech", durationYears: 2, totalFee: 300000, feeAcademicYear: "2026-27" } }), params({ id: pict.id })));
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({ feeStatus: "UNVERIFIED", level: "POSTGRADUATE", stream: "ENGINEERING", specialization: "computer science" });
    const id = created.body.data.id;
    const src = await db.dataSource.findFirstOrThrow({ where: { url: "https://pict.edu/" } });
    const v = await read(await patchProgram(req("", { method: "PATCH", json: { feeStatus: "VERIFIED", feeSourceId: src.id } }), params({ id })));
    expect(v.body.data.feeStatus).toBe("VERIFIED");
    const changed = await read(await patchProgram(req("", { method: "PATCH", json: { totalFee: 320000 } }), params({ id })));
    expect(changed.body.data.feeStatus).toBe("UNVERIFIED");
    const badYear = await patchProgram(req("", { method: "PATCH", json: { feeAcademicYear: "next year" } }), params({ id }));
    expect(badYear.status).toBe(400);
    expect((await deleteProgram(req("", { method: "DELETE" }), params({ id }))).status).toBe(200);
  });
});

describe("error reports", () => {
  it("accepts a report from anyone and lets an admin resolve it, marking the value disputed", async () => {
    as(null);
    const program = await db.program.findFirstOrThrow({ where: { collegeId: pict.id } });
    const short = await report(req("/api/reports", { method: "POST", json: { collegeId: pict.id, message: "short" } }));
    expect(short.status).toBe(400);
    const made = await read(await report(req("/api/reports", { method: "POST", json: { collegeId: pict.id, programId: program.id, field: "Fees", message: "The fee shown is from 2021, not current.", evidenceUrl: "https://pict.edu/fees" } })));
    expect(made.status).toBe(201);
    as(admin.id);
    const open = await read(await listReports(req("/api/admin/reports?status=OPEN")));
    expect(open.body.data.map((r: { id: string }) => r.id)).toContain(made.body.data.id);
    await resolveReport(req("", { method: "PATCH", json: { status: "RESOLVED", resolution: "Confirmed outdated", markDisputed: true } }), params({ id: made.body.data.id }));
    expect((await db.program.findUniqueOrThrow({ where: { id: program.id } })).feeStatus).toBe("DISPUTED");
    expect((await db.dataReport.findUniqueOrThrow({ where: { id: made.body.data.id } })).resolvedById).toBe(admin.id);
  });
});

describe("CSV import", () => {
  const header = "college_slug,college_name,city,state,type,category,website,program_name,degree,duration_years,total_fee,annual_fee,fee_academic_year,source_url";
  const csv = [
    header,
    `test-import-one,"Test Import College, Pune",Pune,Maharashtra,private,engineering,https://example.edu/,B.Tech Computer Science,B.Tech,4,800000,,2026-27,https://example.edu/fees`,
    `test-import-one,"Test Import College, Pune",Pune,Maharashtra,private,engineering,https://example.edu/,B.Tech Computer Science,B.Tech,4,800000,,2026-27,https://example.edu/fees`,
    `,Bad Row,Pune,Maharashtra,NOT_A_TYPE,engineering,,B.Tech,B.Tech,4,,,,`,
    `test-import-one,"Test Import College, Pune",Pune,Maharashtra,private,engineering,,MBA,MBA,2,100,50000,,`,
  ].join("\n");

  it("dry-runs without writing, then imports valid rows as unverified with an audit trail", async () => {
    as(admin.id);
    const dry = await read(await importCsv(req("", { method: "POST", json: { csv, filename: "t.csv", dryRun: true } })));
    expect(dry.body.data).toMatchObject({ status: "PARTIAL", totalRows: 4, failed: 3 });
    expect(await db.college.count({ where: { slug: "test-import-one" } })).toBe(0);

    const real = await read(await importCsv(req("", { method: "POST", json: { csv, filename: "t.csv", dryRun: false } })));
    expect(real.body.data).toMatchObject({ created: 1, failed: 3 });
    const messages = real.body.data.errors.map((e: { message: string }) => e.message).join(" | ");
    expect(messages).toMatch(/Duplicate/);
    expect(messages).toMatch(/type/);
    const p = await db.program.findFirstOrThrow({ where: { college: { slug: "test-import-one" } } });
    expect(p.feeStatus).toBe("UNVERIFIED");
    expect(p.feeSourceId).not.toBeNull();
    expect(await db.importJob.count({ where: { filename: "t.csv" } })).toBe(2);
    expect(await db.auditLog.count({ where: { action: "import.program.create", entityId: p.id } })).toBe(1);

    // re-import updates instead of duplicating
    const again = await read(await importCsv(req("", { method: "POST", json: { csv: [header, csv.split("\n")[1]].join("\n"), dryRun: false } })));
    expect(again.body.data).toMatchObject({ created: 0, updated: 1 });
    expect(await db.program.count({ where: { college: { slug: "test-import-one" } } })).toBe(1);
  });

  it("rejects files with missing columns", async () => {
    as(admin.id);
    const r = await read(await importCsv(req("", { method: "POST", json: { csv: "name,city\nX,Y", dryRun: true } })));
    expect(r.status).toBe(400);
    expect(r.body.error.message).toMatch(/Missing columns/);
  });
});
