import { ok, route, currentUser } from "@/server/http";
import { getConversation } from "@/server/ai/assistant";
import { anonKey } from "@/server/anon";
import { db } from "@/lib/db";

type Ctx = { params: Promise<{ id: string }> };

async function owner() {
  const user = await currentUser();
  return user ? { userId: user.id } : { anonKey: await anonKey(false) };
}

export const GET = route<Ctx>("assistant.conversation.get", async (_req, { params }) => {
  const conv = await getConversation((await params).id, await owner());
  return ok({ id: conv.id, title: conv.title, messages: conv.messages.map((m) => ({ id: m.id, role: m.role, content: m.content, data: m.data, createdAt: m.createdAt })) });
});

export const DELETE = route<Ctx>("assistant.conversation.delete", async (_req, { params }) => {
  const conv = await getConversation((await params).id, await owner());
  await db.conversation.delete({ where: { id: conv.id } });
  return ok({ deleted: true });
});
