import { ok, route, requireUser } from "@/server/http";
import { listConversations } from "@/server/ai/assistant";

export const GET = route("assistant.conversations", async () => {
  const user = await requireUser();
  return ok(await listConversations(user.id));
});
