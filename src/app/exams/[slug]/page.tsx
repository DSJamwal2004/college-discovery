import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { getExam } from "@/server/services/catalog";
import { StatusBadge, SourceLink, Notice } from "@/components/ui";
import { STREAM_LABELS, type Stream } from "@/lib/taxonomy";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const e = await getExam((await params).slug);
  return { title: e ? `${e.shortName} — ${e.name}` : "Exam not found" };
}

export default async function ExamPage({ params }: Props) {
  const e = await getExam((await params).slug);
  if (!e) notFound();
  const byCollege = [...new Map(e.programs.map((pe) => [pe.program.college.slug, { college: pe.program.college, programs: e.programs.filter((x) => x.program.college.slug === pe.program.college.slug) }])).values()];
  return (
    <div className="container-page py-10">
      <nav className="mb-3 text-sm text-ink-3"><Link href="/exams" className="link">Exams</Link></nav>
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={e.status} verifiedAt={e.verifiedAt} source={e.source} />
        <span className="eyebrow">{e.level}</span>
      </div>
      <h1 className="mt-2 text-5xl">{e.shortName}</h1>
      <p className="mt-1 text-lg text-ink-2">{e.name}</p>
      <dl className="mt-6 grid max-w-3xl gap-4 text-sm sm:grid-cols-3">
        <div><dt className="eyebrow">Conducted by</dt><dd className="mt-1">{e.conductingBody ?? <span className="text-ink-4">Not on file</span>}</dd></div>
        <div><dt className="eyebrow">Streams</dt><dd className="mt-1">{e.streams.map((s) => STREAM_LABELS[s as Stream]).join(", ") || "—"}</dd></div>
        <div><dt className="eyebrow">Results reported as</dt><dd className="mt-1">{e.scoreType?.toLowerCase() ?? <span className="text-ink-4">Not on file</span>}</dd></div>
      </dl>
      {e.description ? <p className="mt-6 max-w-3xl leading-relaxed text-ink-2">{e.description}</p> : null}
      <div className="mt-6 flex flex-wrap items-center gap-4">
        {e.website ? (
          <a href={e.website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm link">
            Official website <ExternalLink size={13} />
          </a>
        ) : null}
        <SourceLink source={e.source} />
      </div>
      {e.events.length ? (
        <section className="mt-10">
          <h2 className="mb-2 text-xl">Dates on file</h2>
          <ul className="space-y-1 text-sm">
            {e.events.map((ev) => (
              <li key={ev.id}>{ev.title}: {formatDate(ev.startDate)}{ev.endDate ? ` – ${formatDate(ev.endDate)}` : ""} ({ev.academicYear}) <StatusBadge status={ev.status} verifiedAt={ev.verifiedAt} compact /></li>
            ))}
          </ul>
        </section>
      ) : (
        <Notice className="mt-10 max-w-3xl">No verified exam dates are on file. Dates are announced in the official information bulletin each year.</Notice>
      )}
      <section className="mt-10">
        <h2 className="mb-3 text-xl">Institutions on AdmitIQ that use {e.shortName}</h2>
        {byCollege.length ? (
          <ul className="divide-y divide-line border-y border-line">
            {byCollege.map(({ college, programs }) => (
              <li key={college.slug} className="flex flex-wrap items-baseline gap-3 py-3 text-sm">
                <Link href={`/colleges/${college.slug}`} className="font-medium hover:text-pine-700">{college.name}</Link>
                <span className="text-ink-3">{college.city}</span>
                <span className="ml-auto text-ink-3">
                  {programs.map((p) => `${p.program.degree}${p.status !== "VERIFIED" ? " (unverified link)" : ""}`).filter((v, i, a) => a.indexOf(v) === i).join(", ")}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-3">No programmes linked yet.</p>
        )}
      </section>
    </div>
  );
}
