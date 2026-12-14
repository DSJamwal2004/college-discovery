import { z } from "zod";
import { ok, body, route, requireUser, badRequest } from "@/server/http";
import { deleteAccount } from "@/server/services/students";

export const GET = route("me.get", async () => ok(await requireUser()));

export const DELETE = route("me.delete", async (req) => {
  const user = await requireUser();
  const { confirmEmail } = await body(req, z.object({ confirmEmail: z.string().max(200) }));
  if (confirmEmail.trim().toLowerCase() !== user.email.toLowerCase()) throw badRequest("Type your account email to confirm.");
  await deleteAccount(user.id);
  return ok({ deleted: true });
});
