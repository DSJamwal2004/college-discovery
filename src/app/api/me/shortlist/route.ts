import { ok, body, route, requireUser } from "@/server/http";
import { listShortlist, addToShortlist, shortlistAddSchema } from "@/server/services/students";

export const GET = route("shortlist.list", async () => ok(await listShortlist((await requireUser()).id)));

export const POST = route("shortlist.add", async (req) => {
  const user = await requireUser();
  const { collegeId } = await body(req, shortlistAddSchema);
  return ok(await addToShortlist(user.id, collegeId), { status: 201 });
});
