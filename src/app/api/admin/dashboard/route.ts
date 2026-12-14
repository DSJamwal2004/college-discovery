import { ok, route, requireAdmin } from "@/server/http";
import { dashboard } from "@/server/services/admin";

export const GET = route("admin.dashboard", async () => {
  await requireAdmin();
  return ok(await dashboard());
});
