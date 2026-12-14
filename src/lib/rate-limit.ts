// Fixed-window rate limiter stored in Postgres so it works across serverless instances.
// Approximate by design (see RISK_REGISTER R11). Fails open if the database is unavailable,
// because locking every student out is worse than briefly allowing extra requests.
import { db } from "@/lib/db";
import { log, errorFields } from "@/lib/logger";

export interface RateResult {
  ok: boolean;
  remaining: number;
  resetAt: Date;
}

export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<RateResult> {
  const now = new Date();
  const windowStart = new Date(Math.floor(now.getTime() / (windowSeconds * 1000)) * windowSeconds * 1000);
  const resetAt = new Date(windowStart.getTime() + windowSeconds * 1000);
  try {
    const rows = await db.$queryRaw<{ count: number }[]>`
      INSERT INTO "rate_limits" ("key", "windowStart", "count") VALUES (${key}, ${windowStart}, 1)
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE WHEN "rate_limits"."windowStart" = EXCLUDED."windowStart" THEN "rate_limits"."count" + 1 ELSE 1 END,
        "windowStart" = EXCLUDED."windowStart"
      RETURNING "count"`;
    const count = rows[0]?.count ?? 1;
    return { ok: count <= limit, remaining: Math.max(0, limit - count), resetAt };
  } catch (err) {
    log.error("rate_limit.failed", errorFields(err));
    return { ok: true, remaining: limit, resetAt };
  }
}
