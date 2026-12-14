import { ok, route, notFound } from "@/server/http";
import { getExam } from "@/server/services/catalog";

export const GET = route<{ params: Promise<{ slug: string }> }>("exams.get", async (_req, { params }) => {
  const exam = await getExam((await params).slug.slice(0, 60));
  if (!exam) throw notFound("Exam");
  return ok(exam);
});
