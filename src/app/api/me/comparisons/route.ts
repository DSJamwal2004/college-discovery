import { ok, body, route, requireUser } from "@/server/http";
import { listComparisons, saveComparison, comparisonSchema } from "@/server/services/students";

export const GET = route("comparisons.list", async () => ok(await listComparisons((await requireUser()).id)));

export const POST = route("comparisons.save", async (req) => {
  const user = await requireUser();
  return ok(await saveComparison(user.id, await body(req, comparisonSchema)), { status: 201 });
});
