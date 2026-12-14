// Anonymous visitors get a random, httpOnly cookie so their assistant conversation can continue
// without an account. Only its SHA-256 hash is stored.
import { cookies } from "next/headers";
import { createHash, randomBytes } from "node:crypto";

const COOKIE = "aiq_anon";

export async function anonKey(create: boolean): Promise<string | null> {
  const jar = await cookies();
  let raw = jar.get(COOKIE)?.value;
  if (!raw || !/^[A-Za-z0-9_-]{32,64}$/.test(raw)) {
    if (!create) return null;
    raw = randomBytes(24).toString("base64url");
    jar.set(COOKIE, raw, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 30 });
  }
  return createHash("sha256").update(raw).digest("hex");
}
