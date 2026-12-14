import type { Metadata } from "next";
import Link from "next/link";
import { listExams } from "@/server/services/catalog";
import { StatusBadge } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Entrance exams" };

export default async function ExamsPage() {
  const exams = await listExams();
  return (
    <div className="container-page py-10">
      <p className="eyebrow">Entrance exams</p>
      <h1 className="text-4xl">Exams and the programmes that use them</h1>
      <p className="mt-2 max-w-2xl text-ink-3">Exam details change every cycle. Always read the current information bulletin on the official website.</p>
      <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {exams.map((e) => (
          <li key={e.id}>
            <Link href={`/exams/${e.slug}`} className="flex h-full flex-col rounded-lg border border-line bg-white/50 p-4 hover:border-ink-3">
              <div className="flex items-center justify-between gap-2">
                <span className="eyebrow">{e.level}</span>
                <StatusBadge status={e.status} verifiedAt={e.verifiedAt} compact />
              </div>
              <span className="mt-1 font-display text-2xl">{e.shortName}</span>
              <span className="text-sm text-ink-3">{e.name}</span>
              <span className="mt-auto pt-3 text-xs text-ink-3">{e._count.programs} programmes on file{e.conductingBody ? ` · ${e.conductingBody}` : ""}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
