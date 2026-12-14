import { ok, route } from "@/server/http";
import { listExams } from "@/server/services/catalog";

export const GET = route("exams.list", async () => ok(await listExams()));
