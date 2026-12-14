import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { session, cookieJar } from "../setup";

const url = process.env.DATABASE_URL ?? "";
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(url) || !/_test\b/.test(url)) {
  throw new Error(`Integration tests only run against a local *_test database (got ${url.replace(/\/\/[^@]*@/, "//***@")})`);
}

export const BASE = "http://localhost:3000";

export function as(userId: string | null) {
  session.userId = userId;
}

export function anonymous(cookie?: string) {
  session.userId = null;
  cookieJar.clear();
  if (cookie) cookieJar.set("aiq_anon", cookie);
}

export function req(path: string, init?: { method?: string; json?: unknown; ip?: string }) {
  return new Request(BASE + path, {
    method: init?.method ?? "GET",
    headers: { "content-type": "application/json", "x-forwarded-for": init?.ip ?? "10.0.0.1" },
    body: init?.json !== undefined ? JSON.stringify(init.json) : undefined,
  });
}

export const params = <T extends Record<string, string>>(p: T) => ({ params: Promise.resolve(p) });

export async function read(res: Response) {
  return { status: res.status, body: await res.json() };
}

export async function makeUser(email: string, role: "STUDENT" | "ADMIN" = "STUDENT") {
  await db.user.deleteMany({ where: { email } });
  return db.user.create({ data: { email, name: email.split("@")[0], role, password: await bcrypt.hash("password-123", 4) } });
}

export async function resetVolatile() {
  await db.rateLimit.deleteMany();
}

export async function collegeBySlug(slug: string) {
  return db.college.findUniqueOrThrow({ where: { slug } });
}
