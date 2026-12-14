import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCourse } from "@/server/services/catalog";
import { annualCost } from "@/server/domain/recommend";
import { Money, NirfMark, StatusBadge, ButtonLink } from "@/components/ui";
import { STREAM_LABELS, LEVEL_LABELS, type Stream, type Level } from "@/lib/taxonomy";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ key: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await getCourse(decodeURIComponent((await params).key));
  return { title: c ? `${c.label} colleges` : "Course not found" };
}

export default async function CoursePage({ params }: Props) {
  const key = decodeURIComponent((await params).key);
  const course = await getCourse(key);
  if (!course) notFound();
  const levels = [...new Set(course.programs.map((p) => p.level))];
  return (
    <div className="container-page py-10">
      <nav className="mb-3 text-sm text-ink-3">
        <Link href="/courses" className="link">Courses</Link> / {STREAM_LABELS[course.stream as Stream]}
      </nav>
      <h1 className="text-4xl">{course.label}</h1>
      <p className="mt-2 text-ink-3">
        {course.programs.length} programmes at {new Set(course.programs.map((p) => p.collegeId)).size} institutions.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <ButtonLink href={`/discover?spec=${encodeURIComponent(key)}`} size="sm">Filter colleges</ButtonLink>
        <ButtonLink href={`/recommend?interest=${encodeURIComponent(key)}`} size="sm" variant="secondary">Match me for this course</ButtonLink>
      </div>
      {levels.map((lvl) => (
        <section key={lvl} className="mt-10 overflow-x-auto">
          <h2 className="mb-2 text-xl">{LEVEL_LABELS[lvl as Level]}</h2>
          <table className="w-full min-w-[620px] text-sm">
            <thead>
              <tr className="border-y border-ink text-left text-xs text-ink-3">
                <th className="py-2 pr-3 font-medium">Institution</th>
                <th className="py-2 pr-3 font-medium">Programme</th>
                <th className="py-2 pr-3 text-right font-medium">Per year</th>
                <th className="py-2 pr-3 font-medium">Fee</th>
                <th className="py-2 font-medium">Exams</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {course.programs
                .filter((p) => p.level === lvl)
                .map((p) => {
                  const cost = annualCost(p);
                  const nirf = p.college.rankings.find((r) => r.category.toUpperCase() === course.stream) ?? null;
                  return (
                    <tr key={p.id} className="align-top">
                      <td className="py-3 pr-3">
                        <Link href={`/colleges/${p.college.slug}`} className="font-medium hover:text-pine-700">{p.college.name}</Link>
                        <span className="block text-xs text-ink-3">{p.college.city}, {p.college.state}</span>
                        {nirf?.rank ? <span className="mt-1 inline-block"><NirfMark rank={nirf.rank} category={nirf.category} year={nirf.year} /></span> : null}
                      </td>
                      <td className="py-3 pr-3">{p.degree} · {p.durationYears} yr</td>
                      <td className="py-3 pr-3 text-right"><Money value={cost?.value} estimated={cost?.estimated} /></td>
                      <td className="py-3 pr-3">{cost ? <StatusBadge status={p.feeStatus} verifiedAt={p.verifiedAt} compact /> : null}</td>
                      <td className="py-3 text-ink-3">{p.exams.map((e) => e.exam.shortName).join(", ") || "—"}</td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </section>
      ))}
      {course.related.length ? (
        <section className="mt-12">
          <p className="eyebrow mb-2">Related courses</p>
          <div className="flex flex-wrap gap-2">
            {course.related.map((r) => (
              <Link key={r.key} href={`/courses/${encodeURIComponent(r.key)}`} className="rounded-full border border-line px-3 py-1 text-sm hover:border-ink-3">
                {r.label} <span className="text-ink-4">{r.count}</span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
