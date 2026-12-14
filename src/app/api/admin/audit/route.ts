import { ok, route, requireAdmin } from "@/server/http";
import { listAudit } from "@/server/services/admin";

export const GET = route("admin.audit", async () => {
  await requireAdmin();
  return ok(await listAudit(200));
});
