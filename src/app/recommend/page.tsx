import type { Metadata } from "next";
import { Suspense } from "react";
import { Recommender } from "./Recommender";
import { db } from "@/lib/db";
import { listCourses } from "@/server/services/catalog";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Personal matches" };

export default async function RecommendPage() {
  const [exams, courses, states] = await Promise.all([
    db.exam.findMany({ select: { slug: true, shortName: true, scoreType: true }, orderBy: { shortName: "asc" } }),
    listCourses(),
    db.college.findMany({ select: { state: true }, distinct: ["state"], orderBy: { state: "asc" } }),
  ]);
  return (
    <Suspense>
      <Recommender exams={exams} specs={courses.map((c) => ({ key: c.key, label: c.label, stream: c.stream }))} states={states.map((s) => s.state)} />
    </Suspense>
  );
}
