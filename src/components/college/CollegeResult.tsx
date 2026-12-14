"use client";

import Link from "next/link";
import { Money, NirfMark, Chip } from "@/components/ui";
import { CompareToggle } from "@/components/site/CompareTray";
import { ShortlistButton } from "@/components/college/ShortlistButton";
import { COLLEGE_TYPE_LABELS, type CollegeTypeValue } from "@/lib/taxonomy";

export interface Hit {
  id: string;
  slug: string;
  name: string;
  shortName: string | null;
  city: string;
  state: string;
  type: string;
  established: number | null;
  matchedPrograms: number;
  totalPrograms: number;
  minAnnualFee: number | null;
  minAnnualFeeEstimated: boolean;
  feesVerified: boolean;
  nirf: { rank: number; category: string; year: number } | null;
  highlights: string[];
  why: string[];
}

export function CollegeResult({ hit }: { hit: Hit }) {
  return (
    <article className="group grid gap-4 border-b border-line py-5 sm:grid-cols-[1fr_auto]">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          {hit.nirf ? <NirfMark {...hit.nirf} /> : null}
          <Chip>{COLLEGE_TYPE_LABELS[hit.type as CollegeTypeValue] ?? hit.type}</Chip>
          {hit.established ? <span className="text-xs text-ink-4">Est. {hit.established}</span> : null}
        </div>
        <h3 className="mt-2 font-display text-xl leading-snug">
          <Link href={`/colleges/${hit.slug}`} className="hover:text-pine-700">
            {hit.name}
          </Link>
        </h3>
        <p className="text-sm text-ink-3">
          {hit.city}, {hit.state}
        </p>
        {hit.highlights.length ? (
          <p className="mt-2 line-clamp-2 text-sm text-ink-2">
            <span className="text-ink-4">{hit.matchedPrograms === hit.totalPrograms ? "Programmes" : `${hit.matchedPrograms} matching`}: </span>
            {hit.highlights.join(" · ")}
          </p>
        ) : null}
        {hit.why.length ? <p className="mt-1 text-xs text-ink-3">{hit.why.join(" · ")}</p> : null}
      </div>
      <div className="flex flex-row items-end justify-between gap-3 sm:flex-col sm:items-end">
        <div className="text-right">
          <p className="eyebrow">From / year</p>
          <p className="text-lg">
            <Money value={hit.minAnnualFee} estimated={hit.minAnnualFeeEstimated} />
          </p>
          {hit.minAnnualFee != null ? <p className="text-[11px] text-ink-4">{hit.feesVerified ? "tuition, verified" : "tuition, unverified"}</p> : null}
        </div>
        <div className="flex gap-2">
          <ShortlistButton collegeId={hit.id} compact />
          <CompareToggle item={{ id: hit.id, slug: hit.slug, name: hit.shortName ?? hit.name }} />
        </div>
      </div>
    </article>
  );
}
