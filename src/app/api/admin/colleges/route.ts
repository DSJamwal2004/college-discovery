import { z } from "zod";
import { ok, query, route, requireAdmin } from "@/server/http";
import { listCollegesAdmin } from "@/server/services/admin";

export const GET = route("admin.colleges", async (req) => {
  await requireAdmin();
  const { q } = query(req, z.object({ q: z.string().max(80).optional() }));
  return ok(await listCollegesAdmin(q));
});
