import { ok, body, route, limit, clientIp, currentUser } from "@/server/http";
import { createReport, reportSchema } from "@/server/services/admin";

export const POST = route("reports.create", async (req) => {
  const user = await currentUser();
  await limit(user ? `report:u:${user.id}` : `report:ip:${clientIp(req)}`, 10, 3600);
  return ok(await createReport(user?.id ?? null, await body(req, reportSchema)), { status: 201 });
});
