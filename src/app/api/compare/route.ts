import { z } from "zod";
import { ok, query, route, list, badRequest } from "@/server/http";
import { getCollegesForCompare } from "@/server/services/colleges";

export const GET = route("compare", async (req) => {
  const { ids } = query(req, z.object({ ids: list }));
  const unique = [...new Set(ids ?? [])];
  if (unique.length < 1 || unique.length > 4) throw badRequest("Compare between 1 and 4 colleges.");
  return ok(await getCollegesForCompare(unique));
});
