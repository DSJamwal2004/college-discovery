import { ok, body, route, requireAdmin } from "@/server/http";
import { updateProgram, deleteProgram, programSchema } from "@/server/services/admin";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = route<Ctx>("admin.program.update", async (req, { params }) => {
  const admin = await requireAdmin();
  return ok(await updateProgram(admin.id, (await params).id, await body(req, programSchema.partial())));
});

export const DELETE = route<Ctx>("admin.program.delete", async (_req, { params }) => {
  const admin = await requireAdmin();
  await deleteProgram(admin.id, (await params).id);
  return ok({ deleted: true });
});
