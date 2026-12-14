import type { Metadata } from "next";
import { Suspense } from "react";
import { Discover } from "./Discover";
import { db } from "@/lib/db";
import { listCourses } from "@/server/services/catalog";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Discover colleges" };

export default async function DiscoverPage() {
  const [exams, courses, states] = await Promise.all([
    db.exam.findMany({ select: { slug: true, shortName: true }, orderBy: { shortName: "asc" } }),
    listCourses(),
    db.college.findMany({ select: { state: true, city: true }, distinct: ["state", "city"], orderBy: [{ state: "asc" }, { city: "asc" }] }),
  ]);
  return (
    <Suspense>
      <Discover exams={exams} specs={courses.map((c) => ({ key: c.key, label: c.label }))} places={states} />
    </Suspense>
  );
}
