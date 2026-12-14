import type { Metadata } from "next";
import Link from "next/link";
import { listCourses } from "@/server/services/catalog";
import { STREAM_LABELS, type Stream } from "@/lib/taxonomy";
import { inr } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Courses" };

export default async function CoursesPage() {
  const courses = await listCourses();
  const byStream = Object.entries(
    courses.reduce<Record<string, typeof courses>>((acc, c) => {
      (acc[c.stream] ??= []).push(c);
      return acc;
    }, {}),
  );
  return (
    <div className="container-page py-10">
      <p className="eyebrow">Courses</p>
      <h1 className="text-4xl">Explore by what you want to study</h1>
      <p className="mt-2 max-w-2xl text-ink-3">Each course groups related programmes across institutions. Fee ranges use annual tuition where published, otherwise total fee ÷ duration.</p>
      <div className="mt-10 space-y-12">
        {byStream.map(([stream, list]) => (
          <section key={stream}>
            <h2 className="mb-3 border-b border-ink pb-2 text-2xl">{STREAM_LABELS[stream as Stream] ?? stream}</h2>
            <table className="w-full text-sm">
              <thead className="sr-only sm:not-sr-only">
                <tr className="text-left text-xs text-ink-3">
                  <th className="py-2 font-medium">Course</th>
                  <th className="py-2 font-medium">Degrees</th>
                  <th className="py-2 text-right font-medium">Colleges</th>
                  <th className="hidden py-2 text-right font-medium sm:table-cell">Annual tuition</th>
                  <th className="hidden py-2 pl-4 font-medium md:table-cell">Exams</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {list.map((c) => (
                  <tr key={c.key}>
                    <td className="py-3 pr-3">
                      <Link href={`/courses/${encodeURIComponent(c.key)}`} className="font-display text-lg hover:text-pine-700">
                        {c.label}
                      </Link>
                    </td>
                    <td className="py-3 pr-3 text-ink-3">{c.degrees.slice(0, 4).join(", ")}</td>
                    <td className="num py-3 text-right">{c.colleges}</td>
                    <td className="num hidden py-3 text-right sm:table-cell">
                      {c.minAnnual != null ? (c.minAnnual === c.maxAnnual ? inr(c.minAnnual) : `${inr(c.minAnnual)} – ${inr(c.maxAnnual)}`) : <span className="text-ink-4">n/a</span>}
                    </td>
                    <td className="hidden py-3 pl-4 text-ink-3 md:table-cell">{c.exams.join(", ") || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ))}
      </div>
    </div>
  );
}
