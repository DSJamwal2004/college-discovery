// src/app/compare/page.tsx
"use client";

import { Suspense, useState, useEffect } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import Link from "next/link";
import {
  GitCompare, Plus, X, CheckCircle, XCircle, Star,
  TrendingUp, BookOpen, Award, MapPin, Bookmark,
} from "lucide-react";
import { Button, Badge, StarRating, EmptyState, Spinner } from "@/components/ui";
import {
  formatLPA, formatCurrency, formatPercent, getCollegeTypeLabel,
  getCategoryLabel, cn,
} from "@/lib/utils";
import type { CompareCollegeData } from "@/types";

// ── Inner component that uses useSearchParams ─────────────────────────────────
function CompareContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { data: session } = useSession();

  const ids = searchParams.getAll("id");
  const [colleges, setColleges] = useState<CompareCollegeData[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    if (!ids.length) { setColleges([]); return; }
    setLoading(true);
    setError(null);
    const query = ids.map((id) => `id=${id}`).join("&");
    fetch(`/api/compare?${query}`)
      .then((r) => {
        if (!r.ok) throw new Error("Failed to load colleges");
        return r.json();
      })
      .then(setColleges)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams.toString()]);

  const removeCollege = (id: string) => {
    const next = ids.filter((i) => i !== id);
    if (next.length === 0) router.push("/compare");
    else router.push(`/compare?${next.map((i) => `id=${i}`).join("&")}`);
  };

  const handleSaveComparison = async () => {
    if (!session) { router.push("/login"); return; }
    setSaving(true);
    const [a, b, c] = colleges;
    await fetch("/api/compare", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        collegeAId: a.id,
        collegeBId: b.id,
        collegeCId: c?.id,
        title: colleges.map((c) => c.shortName ?? c.name).join(" vs "),
      }),
    });
    setSaving(false);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  return (
    <>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <GitCompare className="w-6 h-6 text-navy-700" />
            Compare Colleges
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Select up to 3 colleges to compare side-by-side
          </p>
        </div>
        {colleges.length >= 2 && (
          <Button
            onClick={handleSaveComparison}
            loading={saving}
            variant={savedSuccess ? "secondary" : "primary"}
            size="sm"
          >
            <Bookmark className="w-4 h-4" />
            {savedSuccess ? "Saved!" : "Save Comparison"}
          </Button>
        )}
      </div>

      {/* Empty state */}
      {!ids.length && !loading && (
        <div className="bg-white border border-slate-200 rounded-2xl p-10">
          <EmptyState
            icon={<GitCompare className="w-8 h-8" />}
            title="No colleges selected"
            description="Go to the colleges page and click the compare icon on any college card to add it here."
            action={
              <Link href="/colleges">
                <Button size="sm">
                  <Plus className="w-4 h-4" />
                  Browse Colleges
                </Button>
              </Link>
            }
          />
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center py-20">
          <Spinner className="w-8 h-8 text-navy-700" />
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-red-700 text-sm">
          {error}
        </div>
      )}

      {/* Comparison table */}
      {!loading && colleges.length >= 2 && (
        <div className="space-y-6">
          {/* College headers */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
            <div className="grid" style={{ gridTemplateColumns: `200px repeat(${colleges.length}, 1fr)` }}>
              <div className="p-4 bg-slate-50 border-r border-slate-200" />
              {colleges.map((college) => (
                <div key={college.id} className="p-5 border-r last:border-r-0 border-slate-200 relative">
                  <button
                    onClick={() => removeCollege(college.id)}
                    className="absolute top-3 right-3 p-1 rounded text-slate-400 hover:text-red-500 hover:bg-red-50"
                    title="Remove"
                  >
                    <X className="w-4 h-4" />
                  </button>
                  <Link href={`/colleges/${college.slug}`} className="block">
                    <h3 className="font-bold text-navy-900 text-sm leading-snug hover:underline pr-6">
                      {college.name}
                    </h3>
                    <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                      <MapPin className="w-3 h-3" />
                      {college.city}, {college.state}
                    </p>
                    <div className="flex flex-wrap gap-1 mt-2">
                      <Badge variant="default" className="text-xs">
                        {getCategoryLabel(college.category)}
                      </Badge>
                      <Badge variant="info" className="text-xs">
                        {getCollegeTypeLabel(college.type)}
                      </Badge>
                    </div>
                    {college.overallRating && (
                      <div className="mt-2">
                        <StarRating rating={college.overallRating} size="sm" />
                      </div>
                    )}
                  </Link>
                </div>
              ))}
            </div>
          </div>

          {/* Comparison rows */}
          <CompareSection title="Rankings & Ratings" icon={Award}>
            <CompareRow label="NIRF Ranking" values={colleges.map((c) => c.ranking ? `#${c.ranking}` : "N/A")} highlight="lowest" isRank />
            <CompareRow label="Overall Rating" values={colleges.map((c) => c.overallRating?.toFixed(1) ?? "N/A")} highlight="highest" />
            <CompareRow label="Faculty Rating" values={colleges.map((c) => c.facultyRating?.toFixed(1) ?? "N/A")} highlight="highest" />
            <CompareRow label="Infrastructure" values={colleges.map((c) => c.infrastructureRating?.toFixed(1) ?? "N/A")} highlight="highest" />
            <CompareRow label="Placement Rating" values={colleges.map((c) => c.placementRating?.toFixed(1) ?? "N/A")} highlight="highest" />
            <CompareRow label="NAAC Grade" values={colleges.map((c) => c.naacGrade ?? "N/A")} />
            <CompareRow label="NBA Accredited" values={colleges.map((c) => c.nbaAccredited ? "Yes" : "No")} boolValues={colleges.map((c) => c.nbaAccredited)} />
          </CompareSection>

          <CompareSection title="Fees & Financials" icon={BookOpen}>
            <CompareRow label="Annual Fees" values={colleges.map((c) => formatCurrency(c.totalFees, true))} numValues={colleges.map((c) => c.totalFees)} highlight="lowest" />
            <CompareRow label="Acceptance Rate" values={colleges.map((c) => c.acceptanceRate ? `${c.acceptanceRate}%` : "N/A")} />
            <CompareRow label="Established" values={colleges.map((c) => c.established?.toString() ?? "N/A")} />
            <CompareRow label="Affiliation" values={colleges.map((c) => c.affiliation ?? "N/A")} />
          </CompareSection>

          <CompareSection title="Placements" icon={TrendingUp}>
            <CompareRow
              label="Avg Package"
              values={colleges.map((c) => formatLPA(c.avgPackage))}
              numValues={colleges.map((c) => c.avgPackage)}
              highlight="highest"
            />
            <CompareRow
              label="Highest Package"
              values={colleges.map((c) => formatLPA(c.highestPackage))}
              numValues={colleges.map((c) => c.highestPackage)}
              highlight="highest"
            />
            <CompareRow
              label="Placement Rate"
              values={colleges.map((c) => {
                const stat = c.placementStats[0];
                return stat ? formatPercent(stat.placementRate) : "N/A";
              })}
              numValues={colleges.map((c) => c.placementStats[0]?.placementRate ?? null)}
              highlight="highest"
            />
            <CompareRow
              label="Top Recruiters"
              values={colleges.map((c) => {
                const stat = c.placementStats[0];
                return stat?.topRecruiters?.slice(0, 3).join(", ") ?? "N/A";
              })}
            />
          </CompareSection>

          <CompareSection title="Courses Offered" icon={Star}>
            {(() => {
              const allDegrees = [...new Set(colleges.flatMap((c) => c.courses.map((co) => co.degree)))].sort();
              return allDegrees.map((degree) => (
                <CompareRow
                  key={degree}
                  label={degree}
                  values={colleges.map((c) => {
                    const courses = c.courses.filter((co) => co.degree === degree);
                    return courses.length ? courses.map((co) => co.name).join(", ") : "—";
                  })}
                />
              ));
            })()}
          </CompareSection>

          <CompareSection title="Facilities" icon={CheckCircle}>
            {(() => {
              const allFacilities = [
                ...new Set(colleges.flatMap((c) => c.facilities.map((f) => f.name))),
              ].sort();
              return allFacilities.map((facility) => (
                <CompareRow
                  key={facility}
                  label={facility}
                  boolValues={colleges.map((c) =>
                    c.facilities.some((f) => f.name === facility && f.available)
                  )}
                  values={colleges.map((c) =>
                    c.facilities.some((f) => f.name === facility && f.available) ? "Yes" : "No"
                  )}
                />
              ));
            })()}
          </CompareSection>

          {/* Add more colleges prompt */}
          {colleges.length < 3 && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-center">
              <p className="text-amber-800 text-sm font-medium mb-2">
                💡 Add one more college for a 3-way comparison
              </p>
              <Link href="/colleges">
                <Button size="sm" variant="outline" className="border-amber-300 text-amber-700 hover:bg-amber-100">
                  <Plus className="w-4 h-4" />
                  Add College
                </Button>
              </Link>
            </div>
          )}
        </div>
      )}
    </>
  );
}

// ── Page shell — statically renderable ───────────────────────────────────────
export default function ComparePage() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Suspense boundary isolates useSearchParams */}
      <Suspense
        fallback={
          <div className="flex items-center justify-center py-20">
            <Spinner className="w-8 h-8 text-navy-700" />
          </div>
        }
      >
        <CompareContent />
      </Suspense>
    </div>
  );
}

// ─── Sub-components (unchanged) ───────────────────────────────────────────────

function CompareSection({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: React.ElementType;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
      <div className="flex items-center gap-2 px-5 py-3.5 bg-slate-50 border-b border-slate-200">
        <Icon className="w-4 h-4 text-navy-700" />
        <h2 className="font-semibold text-slate-800 text-sm">{title}</h2>
      </div>
      <div className="divide-y divide-slate-100">{children}</div>
    </div>
  );
}

function CompareRow({
  label,
  values,
  numValues,
  boolValues,
  highlight,
  isRank,
}: {
  label: string;
  values: string[];
  numValues?: (number | null | undefined)[];
  boolValues?: boolean[];
  highlight?: "highest" | "lowest";
  isRank?: boolean;
}) {
  const count = values.length;

  let bestIdx = -1;
  if (highlight && numValues) {
    const valid = numValues
      .map((v, i) => ({ v, i }))
      .filter((x) => x.v != null) as { v: number; i: number }[];
    if (valid.length) {
      if (highlight === "highest") bestIdx = valid.reduce((a, b) => (b.v > a.v ? b : a)).i;
      else bestIdx = valid.reduce((a, b) => (b.v < a.v ? b : a)).i;
    }
  }

  return (
    <div className="grid" style={{ gridTemplateColumns: `200px repeat(${count}, 1fr)` }}>
      <div className="px-5 py-3 bg-slate-50/50 border-r border-slate-100 flex items-center">
        <span className="text-xs font-medium text-slate-600">{label}</span>
      </div>
      {values.map((value, i) => {
        const isBest = bestIdx === i;
        const isBool = boolValues !== undefined;
        const boolVal = boolValues?.[i];

        return (
          <div
            key={i}
            className={cn(
              "px-5 py-3 border-r last:border-r-0 border-slate-100 flex items-center",
              isBest && "bg-emerald-50"
            )}
          >
            {isBool ? (
              <span className={cn("flex items-center gap-1 text-sm", boolVal ? "text-emerald-600" : "text-slate-400")}>
                {boolVal ? <CheckCircle className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                {value}
              </span>
            ) : (
              <span
                className={cn(
                  "text-sm",
                  isBest ? "font-semibold text-emerald-700" : "text-slate-700",
                  value === "N/A" || value === "—" ? "text-slate-400" : ""
                )}
              >
                {value}
                {isBest && <span className="ml-1 text-xs text-emerald-600">✓ Best</span>}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
