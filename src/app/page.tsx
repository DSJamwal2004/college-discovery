import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SearchBox } from "@/components/SearchBox";
import { ButtonLink, NirfMark } from "@/components/ui";
import { platformStats, topRanked } from "@/server/services/colleges";
import { listCourses } from "@/server/services/catalog";
import { STREAM_LABELS, type Stream } from "@/lib/taxonomy";
import { inr } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [stats, engg, mgmt, courses] = await Promise.all([platformStats(), topRanked("Engineering", 5), topRanked("Management", 5), listCourses()]);
  const year = engg[0]?.year ?? mgmt[0]?.year;

  return (
    <>
      <section className="paper-grain border-b border-line">
        <div className="container-page grid gap-10 py-16 sm:py-24 lg:grid-cols-[1.35fr_1fr] lg:items-end">
          <div className="animate-rise">
            <p className="eyebrow mb-4">Indian college discovery · sourced, not guessed</p>
            <h1 className="text-[42px] leading-[1.02] sm:text-6xl">
              Choose a college on <em className="font-normal text-pine-700">evidence</em>,<br className="hidden sm:block" /> not on hearsay.
            </h1>
            <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-ink-2">
              Search programmes, fees, rankings and eligibility across Indian institutions. Every figure shows where it came from and whether it has been checked.
            </p>
            <div className="mt-8 max-w-2xl">
              <SearchBox />
            </div>
            <div className="mt-4 flex flex-wrap gap-2 text-sm text-ink-3">
              <span>Try:</span>
              {[
                ["Computer science in Tamil Nadu", "/discover?spec=computer+science&state=Tamil+Nadu"],
                ["MBA via CAT", "/discover?exam=cat&stream=MANAGEMENT"],
                ["Government engineering", "/discover?type=GOVERNMENT&stream=ENGINEERING"],
              ].map(([label, href]) => (
                <Link key={href} href={href} className="link">
                  {label}
                </Link>
              ))}
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line text-sm">
            {[
              [stats.colleges, "institutions"],
              [stats.programs, "programmes"],
              [stats.exams, "entrance exams"],
              [stats.verifiedRankings, "verified NIRF ranks"],
              [stats.verifiedRules, "verified eligibility rules"],
              [stats.sources, "official sources cited"],
            ].map(([n, label]) => (
              <div key={label as string} className="bg-paper px-4 py-4">
                <dt className="text-ink-3">{label}</dt>
                <dd className="num mt-1 text-2xl text-ink">{n}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="container-page grid gap-10 py-16 md:grid-cols-3">
        {[
          ["01", "Find", "Filter by course, state, city, fees, entrance exam and institution type. Fuzzy search forgives typos.", "/discover"],
          ["02", "Match", "Tell us your marks, exams, budget and preferences. Each suggestion explains its score and what is still unknown.", "/recommend"],
          ["03", "Compare", "Put up to four institutions side by side, then shortlist them and track your applications.", "/compare"],
        ].map(([n, title, text, href]) => (
          <Link key={n} href={href} className="group block border-t border-ink pt-4">
            <span className="num text-xs text-ink-3">{n}</span>
            <h2 className="mt-2 flex items-center gap-2 text-2xl">
              {title} <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" aria-hidden />
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-3">{text}</p>
          </Link>
        ))}
      </section>

      {engg.length || mgmt.length ? (
        <section className="border-y border-line bg-paper-2/50">
          <div className="container-page py-14">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="eyebrow">Official ranking · NIRF {year}</p>
                <h2 className="mt-1 text-3xl">Top of their category</h2>
                <p className="mt-1 max-w-xl text-sm text-ink-3">
                  From the Ministry of Education&apos;s National Institutional Ranking Framework. Engineering and management ranks are separate lists and cannot be compared with each other.
                </p>
              </div>
              <a href="https://www.nirfindia.org/" target="_blank" rel="noopener noreferrer" className="text-sm link">
                nirfindia.org
              </a>
            </div>
            <div className="grid gap-8 md:grid-cols-2">
              {[
                ["Engineering", engg],
                ["Management", mgmt],
              ].map(([label, rows]) => (
                <div key={label as string}>
                  <p className="eyebrow mb-2">{label as string}</p>
                  <ol className="divide-y divide-line border-y border-line">
                    {(rows as typeof engg).map((r) => (
                      <li key={r.id}>
                        <Link href={`/colleges/${r.college.slug}`} className="flex items-baseline gap-4 py-3 hover:bg-paper-2">
                          <span className="num w-8 text-right text-lg text-ink-3">{r.rank}</span>
                          <span className="flex-1">
                            <span className="font-medium">{r.college.name}</span>
                            <span className="block text-xs text-ink-3">
                              {r.college.city}, {r.college.state}
                            </span>
                          </span>
                          <NirfMark rank={r.rank!} category={r.category} year={r.year} />
                        </Link>
                      </li>
                    ))}
                  </ol>
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <section className="container-page py-16">
        <div className="mb-6 flex items-end justify-between">
          <div>
            <p className="eyebrow">Browse by course</p>
            <h2 className="mt-1 text-3xl">What do you want to study?</h2>
          </div>
          <Link href="/courses" className="text-sm link">
            All courses
          </Link>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {courses.slice(0, 9).map((c) => (
            <li key={c.key}>
              <Link href={`/courses/${encodeURIComponent(c.key)}`} className="flex h-full flex-col rounded-lg border border-line bg-white/50 p-4 transition-colors hover:border-ink-3">
                <span className="eyebrow">{STREAM_LABELS[c.stream as Stream] ?? c.stream}</span>
                <span className="mt-1 font-display text-lg">{c.label}</span>
                <span className="mt-auto pt-3 text-xs text-ink-3">
                  {c.colleges} colleges
                  {c.minAnnual != null ? (
                    <>
                      {" "}
                      · from <span className="num">{inr(c.minAnnual)}</span>/yr
                    </>
                  ) : null}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="container-page">
        <div className="grid gap-6 rounded-xl border border-ink bg-ink p-8 text-paper md:grid-cols-[1.5fr_1fr] md:items-center">
          <div>
            <h2 className="text-3xl">Not sure where to start?</h2>
            <p className="mt-2 max-w-lg text-paper/70">
              Ask in plain words: &ldquo;B.Tech computer science in Maharashtra under 3 lakh a year&rdquo;. Answers come only from the database, with sources.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 md:justify-end">
            <ButtonLink href="/assistant" variant="secondary" className="!bg-paper !text-ink">
              Ask the assistant
            </ButtonLink>
            <ButtonLink href="/recommend" variant="ghost" className="!text-paper hover:!bg-paper/10">
              Get matches
            </ButtonLink>
          </div>
        </div>
      </section>
    </>
  );
}
