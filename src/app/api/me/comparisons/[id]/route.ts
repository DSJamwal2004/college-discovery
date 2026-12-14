import { ok, route, requireUser } from "@/server/http";
import { deleteComparison } from "@/server/services/students";

export const DELETE = route<{ params: Promise<{ id: string }> }>("comparisons.delete", async (_req, { params }) => {
  const user = await requireUser();
  await deleteComparison(user.id, (await params).id);
  return ok({ deleted: true });
});
