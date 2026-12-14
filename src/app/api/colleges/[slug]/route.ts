import { ok, route, notFound, currentUser } from "@/server/http";
import { getCollegeProfile } from "@/server/services/colleges";
import { recordView } from "@/server/services/students";

export const GET = route<{ params: Promise<{ slug: string }> }>("colleges.get", async (_req, { params }) => {
  const { slug } = await params;
  const college = await getCollegeProfile(slug.slice(0, 100));
  if (!college) throw notFound("College");
  const user = await currentUser();
  if (user) await recordView(user.id, college.id);
  return ok(college);
});
