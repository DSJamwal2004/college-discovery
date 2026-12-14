import { z } from "zod";
import { ok, query, route, requireUser } from "@/server/http";
import { recentSearches, recentViews, clearHistory } from "@/server/services/students";

export const GET = route("history.get", async () => {
  const user = await requireUser();
  const [searches, views] = await Promise.all([recentSearches(user.id, 20), recentViews(user.id, 20)]);
  return ok({ searches, views });
});

export const DELETE = route("history.clear", async (req) => {
  const user = await requireUser();
  const { kind } = query(req, z.object({ kind: z.enum(["searches", "views", "conversations", "all"]).default("all") }));
  await clearHistory(user.id, kind);
  return ok({ cleared: kind });
});
