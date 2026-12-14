import { db } from "@/lib/db";
import { getProvider } from "@/server/ai/provider";

export const dynamic = "force-dynamic";

export async function GET() {
  const started = Date.now();
  let database = "ok";
  try {
    await db.$queryRaw`SELECT 1`;
  } catch {
    database = "unavailable";
  }
  const body = { status: database === "ok" ? "ok" : "degraded", database, ai: getProvider() ? "llm" : "deterministic", ms: Date.now() - started };
  return Response.json(body, { status: database === "ok" ? 200 : 503, headers: { "cache-control": "no-store" } });
}
