// API plumbing: consistent envelopes, validation, auth guards, rate limits, error handling.
//   success → { data, meta? }        error → { error: { code, message, details? } }
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z, ZodError, type ZodType } from "zod";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { log, errorFields } from "@/lib/logger";

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: unknown) {
    super(message);
  }
}

export const badRequest = (message: string, details?: unknown) => new ApiError(400, "bad_request", message, details);
export const unauthorized = () => new ApiError(401, "unauthorized", "Sign in to continue.");
export const forbidden = () => new ApiError(403, "forbidden", "You do not have access to this resource.");
export const notFound = (what = "Resource") => new ApiError(404, "not_found", `${what} not found.`);

export function ok<T>(data: T, init?: { status?: number; meta?: Record<string, unknown>; headers?: Record<string, string> }) {
  return NextResponse.json(init?.meta ? { data, meta: init.meta } : { data }, { status: init?.status ?? 200, headers: init?.headers });
}

type Handler<C> = (req: Request, ctx: C) => Promise<Response>;

export function route<C = unknown>(name: string, fn: Handler<C>): (req: Request, ctx?: C) => Promise<Response> {
  return async (req, ctx) => {
    const started = Date.now();
    try {
      const res = await fn(req, ctx as C);
      log.info("api", { route: name, method: req?.method, status: res.status, ms: Date.now() - started });
      return res;
    } catch (err) {
      if (err instanceof ApiError) {
        log.info("api", { route: name, method: req?.method, status: err.status, code: err.code, ms: Date.now() - started });
        return NextResponse.json({ error: { code: err.code, message: err.message, details: err.details } }, { status: err.status });
      }
      if (err instanceof ZodError) {
        return NextResponse.json(
          { error: { code: "validation_failed", message: "Some fields are invalid.", details: z.flattenError(err) } },
          { status: 400 },
        );
      }
      const id = crypto.randomUUID();
      log.error("api.unhandled", { route: name, method: req?.method, id, ...errorFields(err) });
      return NextResponse.json({ error: { code: "internal", message: `Something went wrong (ref ${id.slice(0, 8)}).` } }, { status: 500 });
    }
  };
}

export async function body<T>(req: Request, schema: ZodType<T>): Promise<T> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw badRequest("Request body must be JSON.");
  }
  return schema.parse(raw);
}

export function query<T>(req: Request, schema: ZodType<T>): T {
  const sp = new URL(req.url).searchParams;
  const obj: Record<string, string | string[]> = {};
  for (const key of new Set(sp.keys())) {
    const all = sp.getAll(key);
    obj[key] = all.length > 1 ? all : all[0];
  }
  return schema.parse(obj);
}

export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip") || "unknown";
}

export async function limit(key: string, max: number, windowSeconds: number) {
  const r = await rateLimit(key, max, windowSeconds);
  if (!r.ok) {
    throw new ApiError(429, "rate_limited", `Too many requests. Try again after ${r.resetAt.toLocaleTimeString("en-IN")}.`);
  }
}

export interface CurrentUser {
  id: string;
  email: string;
  name: string | null;
  role: "STUDENT" | "ADMIN";
}

/** Session user re-read from the database, so deleted users and revoked admins lose access at once. */
export async function currentUser(): Promise<CurrentUser | null> {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return null;
  return db.user.findUnique({ where: { id: session.user.id }, select: { id: true, email: true, name: true, role: true } });
}

export async function requireUser(): Promise<CurrentUser> {
  const user = await currentUser();
  if (!user) throw unauthorized();
  return user;
}

export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.role !== "ADMIN") throw forbidden();
  return user;
}

/** Comma-separated or repeated query params → string[] */
export const list = z
  .union([z.string(), z.array(z.string())])
  .optional()
  .transform((v) => (v == null ? undefined : (Array.isArray(v) ? v : v.split(",")).map((s) => s.trim()).filter(Boolean)));
