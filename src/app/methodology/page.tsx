import type { Metadata } from "next";
import Link from "next/link";
import { StatusBadge } from "@/components/ui";
import { platformStats } from "@/server/services/colleges";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Data & methodology" };

export default async function Methodology() {
  const [stats, sources] = await Promise.all([platformStats(), db.dataSource.findMany({ where: { kind: { not: "LEGACY_IMPORT" } }, orderBy: { name: "asc" } })]);
  return (
    <div className="container-page max-w-3xl py-12">
      <p className="eyebrow">Trust</p>
      <h1 className="text-5xl">Data &amp; methodology</h1>
      <div className="mt-8 space-y-10 leading-relaxed text-ink-2">
        <section>
          <h2 className="mb-2 text-2xl text-ink">Every value carries a status</h2>
          <ul className="space-y-2">
            <li className="flex gap-3"><StatusBadge status="VERIFIED" verifiedAt={new Date()} /> checked against the cited official source, with the date it was retrieved.</li>
            <li className="flex gap-3"><StatusBadge status="VERIFIED" verifiedAt={new Date("2000-01-01")} /> verified more than a year ago: confirm it is still current.</li>
            <li className="flex gap-3"><StatusBadge status="UNVERIFIED" /> not yet checked. Many values were inherited from AdmitIQ&apos;s first dataset and are being re-checked.</li>
            <li className="flex gap-3"><StatusBadge status="DISPUTED" /> a report or check contradicts the value.</li>
          </ul>
          <p className="mt-3">Missing data is shown as &ldquo;Not available&rdquo;. We do not fill gaps with averages or estimates, with one labelled exception: when only a total programme fee is published, the annual figure is total ÷ years and marked with ≈.</p>
        </section>
        <section>
          <h2 className="mb-2 text-2xl text-ink">What we do not do</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>We do not predict your chance of admission. Seat allotment depends on ranks, categories and counselling rounds we do not model.</li>
            <li>We do not publish user reviews or star ratings.</li>
            <li>We do not mix ranking categories: an engineering rank is never compared with a management rank.</li>
            <li>The assistant answers only from this database. If a language model is enabled, it can only rephrase retrieved facts, and answers naming institutions it was not given are discarded.</li>
          </ul>
        </section>
        <section>
          <h2 className="mb-2 text-2xl text-ink">How matches are scored</h2>
          <p>
            The <Link className="link" href="/recommend">matcher</Link> scores six factors you can weigh: course fit, budget, location, eligibility, institution type and NIRF rank. A factor with no data is left out of the score rather than counted as zero, and each result shows how much of its score rests on known data (&ldquo;coverage&rdquo;).
          </p>
        </section>
        <section>
          <h2 className="mb-2 text-2xl text-ink">Official sources cited ({sources.length})</h2>
          <ul className="space-y-1 text-sm">
            {sources.map((s) => (
              <li key={s.id}>
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="link">{s.name}</a>
                <span className="text-ink-4"> · retrieved {formatDate(s.retrievedAt)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-ink-3">
            Coverage today: {stats.colleges} institutions, {stats.programs} programmes, {stats.verifiedRankings} verified NIRF ranks and {stats.verifiedRules} verified eligibility rules.
          </p>
        </section>
        <section id="report">
          <h2 className="mb-2 text-2xl text-ink">Found a mistake?</h2>
          <p>Every college page has a &ldquo;Report incorrect information&rdquo; button at the bottom. Include a link to the official page that shows the correct value; an editor checks it and the change is recorded in an audit log.</p>
        </section>
      </div>
    </div>
  );
}
