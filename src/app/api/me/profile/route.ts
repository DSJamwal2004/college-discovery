import { ok, body, route, requireUser } from "@/server/http";
import { getProfile, saveProfile, profileSchema } from "@/server/services/students";

export const GET = route("profile.get", async () => ok(await getProfile((await requireUser()).id)));

export const PUT = route("profile.save", async (req) => {
  const user = await requireUser();
  return ok(await saveProfile(user.id, await body(req, profileSchema)));
});
