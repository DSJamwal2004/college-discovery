import { ok, route } from "@/server/http";
import { listCourses } from "@/server/services/catalog";

export const GET = route("courses.list", async () => ok(await listCourses()));
