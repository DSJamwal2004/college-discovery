import { ok, body, route, requireAdmin } from "@/server/http";
import { listSources, createSource, sourceSchema } from "@/server/services/admin";

export const GET = route("admin.sources", async () => {
  await requireAdmin();
  return ok(await listSources());
});

export const POST = route("admin.sources.create", async (req) => {
  const admin = await requireAdmin();
  return ok(await createSource(admin.id, await body(req, sourceSchema)), { status: 201 });
});
