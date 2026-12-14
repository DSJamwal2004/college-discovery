import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { getCollegeProfile } from "@/server/services/colleges";
import { annualCost } from "@/server/domain/recommend";
import { db } from "@/lib/db";
import { Chip, Money, NirfMark, SectionTitle, SourceLink, StatusBadge, Unknown, Notice } from "@/components/ui";
import { CompareToggle } from "@/components/site/CompareTray";
import { ShortlistButton } from "@/components/college/ShortlistButton";
import { EligibilityChecker } from "@/components/college/EligibilityChecker";
import { ReportForm } from "@/components/college/ReportForm";
import { COLLEGE_TYPE_LABELS, LEVEL_LABELS, STREAM_LABELS, type CollegeTypeValue, type Level, type Stream } from "@/lib/taxonomy";
import { formatDate, hostname, inr } from "@/lib/format";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await db.college.findUnique({ where: { slug: (await params).slug }, select: { name: true, city: true, state: true } });
  return c ? { title: c.name, description: `Programmes, fees, eligibility and rankings for ${c.name}, ${c.city}, ${c.state}, with sources.` } : { title: "College not found" };
}

export default async function CollegePage({ params }: Props) {
  const c = await getCollegeProfile((await params).slug);
  if (!c) notFound();
  const exams = await db.exam.findMany({ select: { slug: true, shortName: true }, orderBy: { shortName: "asc" } });

  const latestNirf = c.rankings.filter((r) => r.body === "NIRF" && r.status === "VERIFIED" && r.rank);
  const latestYear = Math.max(0, ...latestNirf.map((r) => r.year));
  const currentRanks = latestNirf.filter((r) => r.year === latestYear);
  const naac = c.accreditations.find((a) => a.body === "NAAC");
  const programLabel = (p: (typeof c.programs)[number]) => `${p.degree} ${p.name.replace(new RegExp(`^${p.degree.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*(in\\s+)?`, "i"), "")}`.trim();
  const examLinks = [...new Map(c.programs.flatMap((p) => p.exams.map((e) => [e.exam.slug, e.exam] as const))).values()];
  const levels = [...new Set(c.programs.map((p) => p.level))];
  const sources = [
    ...new Map(
      [c.source, ...c.programs.flatMap((p) => [p.source, p.feeSource, ...p.eligibility.map((e) => e.source)]), ...c.rankings.map((r) => r.source), ...c.accreditations.map((a) => a.source), ...c.placementStats.map((p) => p.source)]
        .filter((s): s is NonNullable<typeof s> => !!s)
        .map((s) => [s.id, s]),
    ).values(),
  ];
  const nav = [
    ["programmes", "Programmes & fees"],
    ["eligibility", "Eligibility"],
    ["rankings", "Rankings"],
    ["placements", "Placements"],
    ["campus", "Campus"],
    ["sources", "Sources"],
  ];

  return (
    <article>
      <header className="paper-grain border-b border-line">
        <div className="container-page py-10">
          <nav className="mb-4 text-sm text-ink-3" aria-label="Breadcrumb">
            <Link href="/discover" className="link">
              Discover
            </Link>{" "}
            / <Link href={`/discover?state=${encodeURIComponent(c.state)}`} className="link">{c.state}</Link>
          </nav>
          <div className="flex flex-wrap items-center gap-2">
            {currentRanks.map((r) => (
              <NirfMark key={r.id} rank={r.rank!} category={r.category} year={r.year} />
            ))}
            <Chip>{COLLEGE_TYPE_LABELS[c.type as CollegeTypeValue]}</Chip>
            <Chip>{STREAM_LABELS[c.category as Stream]}</Chip>
            {naac?.grade ? (
              <Chip tone={naac.status === "VERIFIED" ? "good" : "plain"}>
                NAAC {naac.grade}
                {naac.status !== "VERIFIED" ? <span className="text-ink-4"> · unverified</span> : null}
              </Chip>
            ) : null}
          </div>
          <h1 className="mt-3 max-w-4xl text-4xl leading-tight sm:text-5xl">{c.name}</h1>
          <p className="mt-2 text-ink-2">
            {c.city}, {c.state}
            {c.established ? <span className="text-ink-3"> · established {c.established}</span> : null}
            {c.affiliation ? <span className="text-ink-3"> · {c.affiliation}</span> : null}
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-2">
            <ShortlistButton collegeId={c.id} />
            <CompareToggle item={{ id: c.id, slug: c.slug, name: c.shortName ?? c.name }} />
            {c.website ? (
              <a href={c.website} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line bg-white/60 px-3 text-[13px] hover:border-ink-3">
                {hostname(c.website)} <ExternalLink size={13} aria-hidden />
              </a>
            ) : null}
            {c.admissionsUrl ? (
              <a href={c.admissionsUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line bg-white/60 px-3 text-[13px] hover:border-ink-3">
                Official admissions <ExternalLink size={13} aria-hidden />
              </a>
            ) : null}
          </div>
          <div className="mt-6 flex items-center gap-2 text-xs text-ink-3">
            Institution record: <StatusBadge status={c.status} verifiedAt={c.verifiedAt} source={c.source} /> <span>Last updated {formatDate(c.updatedAt)}</span>
          </div>
        </div>
        <nav className="container-page flex gap-5 overflow-x-auto text-sm" aria-label="Sections">
          {nav.map(([id, label]) => (
            <a key={id} href={`#${id}`} className="whitespace-nowrap border-b-2 border-transparent py-3 text-ink-3 hover:border-ink hover:text-ink">
              {label}
            </a>
          ))}
        </nav>
      </header>

      <div className="container-page space-y-16 py-12">
        {c.description ? (
          <div className="max-w-3xl">
            <p className="text-lg leading-relaxed text-ink-2">{c.description}</p>
            {c.status !== "VERIFIED" ? <p className="mt-1 text-xs text-ink-4">Descriptive text has not been verified and may contain the institution&apos;s own claims.</p> : null}
          </div>
        ) : null}

        <section>
          <SectionTitle id="programmes" eyebrow={`${c.programs.length} programmes`} title="Programmes & fees">
            Tuition as published by the source. Where only a total fee is on file, the annual figure is estimated (marked ≈). Hostel, mess and exam fees are not included.
          </SectionTitle>
          {levels.map((lvl) => (
            <div key={lvl} className="mb-8 overflow-x-auto">
              <p className="eyebrow mb-2">{LEVEL_LABELS[lvl as Level]}</p>
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="border-y border-ink text-left text-xs text-ink-3">
                    <th className="py-2 pr-4 font-medium">Programme</th>
                    <th className="py-2 pr-4 font-medium">Duration</th>
                    <th className="py-2 pr-4 text-right font-medium">Per year</th>
                    <th className="py-2 pr-4 text-right font-medium">Total</th>
                    <th className="py-2 pr-4 font-medium">Fee status</th>
                    <th className="py-2 font-medium">Entrance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {c.programs
                    .filter((p) => p.level === lvl)
                    .map((p) => {
                      const cost = annualCost(p);
                      return (
                        <tr key={p.id} className="align-top">
                          <td className="py-3 pr-4">
                            <span className="font-medium">{programLabel(p)}</span>
                            {p.totalSeats ? <span className="block text-xs text-ink-4">{p.totalSeats} seats (unverified)</span> : null}
                          </td>
                          <td className="num py-3 pr-4">{p.durationYears} yr</td>
                          <td className="py-3 pr-4 text-right">
                            <Money value={cost?.value} estimated={cost?.estimated} />
                          </td>
                          <td className="py-3 pr-4 text-right">
                            <Money value={p.totalFee} />
                          </td>
                          <td className="py-3 pr-4">
                            {p.totalFee != null || p.annualFee != null ? (
                              <div className="space-y-0.5">
                                <StatusBadge status={p.feeStatus} verifiedAt={p.verifiedAt} source={p.feeSource} />
                                <p className="text-[11px] text-ink-4">{p.feeAcademicYear ? `Year ${p.feeAcademicYear}` : "Academic year unknown"}</p>
                              </div>
                            ) : (
                              <Unknown />
                            )}
                          </td>
                          <td className="py-3">
                            {p.exams.length ? (
                              <div className="flex flex-wrap gap-1">
                                {p.exams.map((e) => (
                                  <Link key={e.exam.slug} href={`/exams/${e.exam.slug}`} className="rounded border border-line px-1.5 text-xs hover:border-ink-3" title={e.status === "VERIFIED" ? "Verified" : "Unverified link"}>
                                    {e.exam.shortName}
                                    {e.status !== "VERIFIED" ? <span className="text-ink-4">?</span> : null}
                                  </Link>
                                ))}
                              </div>
                            ) : (
                              <Unknown>Not on file</Unknown>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          ))}
        </section>

        <section>
          <SectionTitle id="eligibility" eyebrow="Rule-based, no guesses" title="Check your eligibility">
            Compares your marks with the requirements on file. Unverified requirements are flagged and never counted as met.
          </SectionTitle>
          <EligibilityChecker
            exams={exams}
            programs={c.programs.map((p) => ({
              id: p.id,
              label: programLabel(p),
              rules: p.eligibility.map((r) => ({ ...r, exam: r.exam, source: r.source, verifiedAt: r.verifiedAt?.toISOString() ?? null })),
            }))}
          />
          {examLinks.length ? (
            <p className="mt-4 text-sm text-ink-3">
              Entrance exams on file:{" "}
              {examLinks.map((e, i) => (
                <span key={e.slug}>
                  {i ? ", " : ""}
                  <Link className="link" href={`/exams/${e.slug}`}>
                    {e.shortName}
                  </Link>
                </span>
              ))}
            </p>
          ) : null}
        </section>

        <section>
          <SectionTitle id="rankings" title="Rankings & accreditation">
            Only rankings from the official NIRF lists are shown. A rank belongs to one category and one year.
          </SectionTitle>
          {c.rankings.length ? (
            <ul className="divide-y divide-line border-y border-line">
              {c.rankings.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                  <span className="num w-14 text-2xl">{r.rank ? `#${r.rank}` : r.rankBand}</span>
                  <span className="flex-1">
                    {r.body} {r.year} · {r.category}
                  </span>
                  <StatusBadge status={r.status} verifiedAt={r.verifiedAt} source={r.source} />
                  <SourceLink source={r.source} />
                </li>
              ))}
            </ul>
          ) : (
            <Notice>Not in the NIRF lists on file. That means it was not ranked (or did not participate) in those lists, not that it ranks low.</Notice>
          )}
          {c.accreditations.length ? (
            <ul className="mt-4 flex flex-wrap gap-3 text-sm">
              {c.accreditations.map((a) => (
                <li key={a.id} className="flex items-center gap-2 rounded-md border border-line px-3 py-2">
                  <span className="font-medium">
                    {a.body} {a.grade}
                  </span>
                  {a.validUntil ? <span className="text-xs text-ink-3">valid to {formatDate(a.validUntil)}</span> : null}
                  <StatusBadge status={a.status} verifiedAt={a.verifiedAt} source={a.source} />
                </li>
              ))}
            </ul>
          ) : null}
        </section>

        <section>
          <SectionTitle id="placements" title="Placements">
            Placement figures are self-reported by institutions and vary by programme. Check which programmes a figure covers.
          </SectionTitle>
          {c.placementStats.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead>
                  <tr className="border-y border-ink text-left text-xs text-ink-3">
                    <th className="py-2 pr-4 font-medium">Year</th>
                    <th className="py-2 pr-4 text-right font-medium">Average</th>
                    <th className="py-2 pr-4 text-right font-medium">Median</th>
                    <th className="py-2 pr-4 text-right font-medium">Highest</th>
                    <th className="py-2 pr-4 text-right font-medium">Placed</th>
                    <th className="py-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {c.placementStats.map((p) => (
                    <tr key={p.id}>
                      <td className="num py-3 pr-4">
                        {p.year}
                        {p.programScope ? <span className="block font-sans text-xs text-ink-4">{p.programScope}</span> : null}
                      </td>
                      <td className="py-3 pr-4 text-right"><Money value={p.avgPackage} /></td>
                      <td className="py-3 pr-4 text-right"><Money value={p.medianPackage} /></td>
                      <td className="py-3 pr-4 text-right"><Money value={p.highestPackage} /></td>
                      <td className="num py-3 pr-4 text-right">{p.placementRate != null ? `${p.placementRate}%` : <Unknown />}</td>
                      <td className="py-3"><StatusBadge status={p.status} verifiedAt={p.verifiedAt} source={p.source} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {c.placementStats[0]?.topRecruiters.length ? (
                <p className="mt-3 text-sm text-ink-3">Recruiters listed: {c.placementStats[0].topRecruiters.join(", ")}</p>
              ) : null}
            </div>
          ) : (
            <Notice>No placement data on file. Ask the institution for its latest audited placement report (NIRF submissions include graduate outcomes).</Notice>
          )}
        </section>

        <section>
          <SectionTitle id="campus" title="Campus" />
          {c.facilities.length ? (
            <>
              <ul className="flex flex-wrap gap-2">
                {c.facilities.map((f) => (
                  <li key={f.id}>
                    <Chip>{f.name}</Chip>
                  </li>
                ))}
              </ul>
              {c.facilities.some((f) => f.status !== "VERIFIED") ? <p className="mt-2 text-xs text-ink-4">Facility list is unverified.</p> : null}
            </>
          ) : (
            <Unknown>No facility information on file.</Unknown>
          )}
          {c.scholarships.length ? (
            <div className="mt-6">
              <p className="eyebrow mb-2">Scholarships</p>
              <ul className="space-y-2 text-sm">
                {c.scholarships.map((s) => (
                  <li key={s.id}>
                    <span className="font-medium">{s.name}</span> · {s.provider} {s.amountText ? `· ${s.amountText}` : null} <StatusBadge status={s.status} verifiedAt={s.verifiedAt} source={s.source} />
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {c.events.length ? (
            <div className="mt-6">
              <p className="eyebrow mb-2">Admission dates</p>
              <ul className="space-y-1 text-sm">
                {c.events.map((e) => (
                  <li key={e.id}>
                    {e.title}: {formatDate(e.startDate)}
                    {e.endDate ? ` – ${formatDate(e.endDate)}` : ""} ({e.academicYear}) <StatusBadge status={e.status} verifiedAt={e.verifiedAt} source={e.source} />
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {c.phone || c.email ? (
            <p className="mt-6 text-sm text-ink-3">
              Contact (unverified): {[c.phone, c.email].filter(Boolean).join(" · ")}
            </p>
          ) : null}
        </section>

        <section>
          <SectionTitle id="sources" title="Sources">
            Where the information on this page comes from. &ldquo;Legacy dataset&rdquo; marks values inherited from AdmitIQ&apos;s first version that have not yet been checked.
          </SectionTitle>
          <ul className="space-y-2 text-sm">
            {sources.map((s) => (
              <li key={s.id} className="flex flex-wrap items-baseline gap-2">
                <span className="eyebrow w-28">{s.kind.replace(/_/g, " ").toLowerCase()}</span>
                {s.kind === "LEGACY_IMPORT" ? <span>{s.name}</span> : <SourceLink source={s} />}
              </li>
            ))}
          </ul>
          <div id="report" className="mt-8">
            <ReportForm collegeId={c.id} programs={c.programs.map((p) => ({ id: p.id, label: programLabel(p) }))} />
          </div>
          <p className="mt-6 text-xs text-ink-4">Figures in INR. {inr(100000)} = one lakh rupees.</p>
        </section>
      </div>
    </article>
  );
}
