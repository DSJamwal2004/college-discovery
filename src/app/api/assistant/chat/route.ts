import { ok, body, route, limit, clientIp, currentUser } from "@/server/http";
import { chat, chatSchema } from "@/server/ai/assistant";
import { anonKey } from "@/server/anon";
import { getProfile, academicsFromProfile } from "@/server/services/students";

export const POST = route("assistant.chat", async (req) => {
  const user = await currentUser();
  await limit(user ? `chat:u:${user.id}` : `chat:ip:${clientIp(req)}`, user ? 40 : 20, 300);
  const input = await body(req, chatSchema);
  const owner = user ? { userId: user.id } : { anonKey: await anonKey(true) };
  const academics = user ? academicsFromProfile(await getProfile(user.id)) : null;
  return ok(await chat(input, owner, academics));
});
