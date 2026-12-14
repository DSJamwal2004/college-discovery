import { ok, body, route, requireAdmin } from "@/server/http";
import { createProgram, programSchema } from "@/server/services/admin";

export const POST = route<{ params: Promise<{ id: string }> }>("admin.program.create", async (req, { params }) => {
  const admin = await requireAdmin();
  return ok(await createProgram(admin.id, (await params).id, await body(req, programSchema)), { status: 201 });
});
