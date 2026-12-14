import { ok, body, route, requireUser } from "@/server/http";
import { updateShortlist, removeFromShortlist, shortlistUpdateSchema } from "@/server/services/students";

type Ctx = { params: Promise<{ collegeId: string }> };

export const PATCH = route<Ctx>("shortlist.update", async (req, { params }) => {
  const user = await requireUser();
  const data = await body(req, shortlistUpdateSchema);
  return ok(await updateShortlist(user.id, (await params).collegeId, data));
});

export const DELETE = route<Ctx>("shortlist.remove", async (_req, { params }) => {
  const user = await requireUser();
  await removeFromShortlist(user.id, (await params).collegeId);
  return ok({ removed: true });
});
