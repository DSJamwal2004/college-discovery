import { ok, query, route, currentUser, limit, clientIp } from "@/server/http";
import { searchColleges, searchSchema, defaultSort } from "@/server/services/search";
import { recordSearch } from "@/server/services/students";

export const GET = route("colleges.search", async (req) => {
  await limit(`search:${clientIp(req)}`, 120, 60);
  const params = query(req, searchSchema);
  const result = await searchColleges(params);
  const user = await currentUser();
  if (user && params.page === 1 && new URL(req.url).searchParams.get("record") === "1") {
    const { page: _p, limit: _l, ...filters } = params;
    void _p; void _l;
    await recordSearch(user.id, params.q ?? "", filters, result.total);
  }
  return ok(result.hits, { meta: { total: result.total, page: result.page, limit: result.limit, totalPages: result.totalPages, facets: result.facets, sort: params.sort ?? defaultSort(params) } });
});
