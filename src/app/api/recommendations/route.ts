import { z } from "zod";
import { ok, body, route, limit, clientIp, currentUser } from "@/server/http";
import { recommend, preferencesSchema, academicsSchema } from "@/server/services/recommendations";
import { getProfile, academicsFromProfile } from "@/server/services/students";

const schema = z.object({
  preferences: preferencesSchema,
  academics: academicsSchema.optional(),
  useProfileAcademics: z.boolean().optional(),
  limit: z.number().int().min(1).max(50).default(20),
});

export const POST = route("recommendations", async (req) => {
  await limit(`rec:${clientIp(req)}`, 30, 60);
  const input = await body(req, schema);
  let academics = input.academics ?? {};
  if (input.useProfileAcademics) {
    const user = await currentUser();
    if (user) academics = { ...(academicsFromProfile(await getProfile(user.id)) ?? {}), ...stripNulls(academics) };
  }
  const result = await recommend(input.preferences, academics, input.limit);
  return ok(result.results, { meta: { considered: result.considered, weights: result.weights } });
});

function stripNulls<T extends object>(o: T): Partial<T> {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v != null && !(Array.isArray(v) && v.length === 0))) as Partial<T>;
}
