import { ok, body, route, requireAdmin } from "@/server/http";
import { getCollegeAdmin, updateCollege, collegeUpdateSchema } from "@/server/services/admin";

type Ctx = { params: Promise<{ id: string }> };

export const GET = route<Ctx>("admin.college.get", async (_req, { params }) => {
  await requireAdmin();
  return ok(await getCollegeAdmin((await params).id));
});

export const PATCH = route<Ctx>("admin.college.update", async (req, { params }) => {
  const admin = await requireAdmin();
  return ok(await updateCollege(admin.id, (await params).id, await body(req, collegeUpdateSchema)));
});
