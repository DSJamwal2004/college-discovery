import { ok, body, route, requireAdmin } from "@/server/http";
import { resolveReport, resolveSchema } from "@/server/services/admin";

export const PATCH = route<{ params: Promise<{ id: string }> }>("admin.report.resolve", async (req, { params }) => {
  const admin = await requireAdmin();
  await resolveReport(admin.id, (await params).id, await body(req, resolveSchema));
  return ok({ resolved: true });
});
