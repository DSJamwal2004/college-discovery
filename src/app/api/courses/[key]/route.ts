import { ok, route, notFound } from "@/server/http";
import { getCourse } from "@/server/services/catalog";

export const GET = route<{ params: Promise<{ key: string }> }>("courses.get", async (_req, { params }) => {
  const course = await getCourse((await params).key.slice(0, 60));
  if (!course) throw notFound("Course");
  return ok(course);
});
