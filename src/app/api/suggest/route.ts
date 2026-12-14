import { z } from "zod";
import { ok, query, route, limit, clientIp } from "@/server/http";
import { suggest } from "@/server/services/search";

export const GET = route("suggest", async (req) => {
  await limit(`suggest:${clientIp(req)}`, 240, 60);
  const { q } = query(req, z.object({ q: z.string().max(80).default("") }));
  return ok(await suggest(q), { headers: { "cache-control": "public, max-age=60" } });
});
