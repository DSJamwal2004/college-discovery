import { z } from "zod";
import { ok, query, route, requireAdmin } from "@/server/http";
import { listReports } from "@/server/services/admin";

export const GET = route("admin.reports", async (req) => {
  await requireAdmin();
  const { status } = query(req, z.object({ status: z.enum(["OPEN", "RESOLVED", "REJECTED"]).optional() }));
  return ok(await listReports(status));
});
