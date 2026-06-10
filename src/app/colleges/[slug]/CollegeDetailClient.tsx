// src/app/colleges/[slug]/CollegeDetailClient.tsx
"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  MapPin, Award, Star, TrendingUp, BookOpen, Bookmark,
  GitCompare, Globe, Phone, Mail, CheckCircle, XCircle,
  Users, Calendar, ChevronRight, Building2, GraduationCap,
} from "lucide-react";
import {
  Badge, Button, Card, StarRating, Divider,
} from "@/components/ui";
import {
  formatLPA, formatCurrency, getCollegeTypeLabel, getCollegeTypeBadgeColor,
  getCategoryLabel, formatPercent, cn,
} from "@/lib/utils";
import type { CollegeWithRelations } from "@/types";

const TABS = ["Overview", "Courses", "Placements", "Reviews"] as const;
type Tab = typeof TABS[number];

export function CollegeDetailClient({ college }: { college: CollegeWithRelations }) {
  const { data: session } = useSession();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<Tab>("Overview");
  const [saved, setSaved] = useState(false);
  const [savingState, setSavingState] = useState<"idle" | "loading">("idle");

  const handleSave = async () => {
    if (!session) { router.push("/login"); return; }
    setSavingState("loading");
    if (saved) {
      await fetch(`/api/saved?collegeId=${college.id}`, { method: "DELETE" });
      setSaved(false);
    } else {
      await fetch("/api/saved", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ collegeId: college.id }),
      });
      setSaved(true);
    }
    setSavingState("idle");
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 text-sm text-slate-500 mb-6">
        <Link href="/colleges" className="hover:text-slate-900">Colleges</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-slate-900 font-medium">{college.shortName ?? college.name}</span>
      </nav>

      {/* Hero header */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm mb-6">
        <div className="h-2 bg-gradient-to-r from-navy-900 via-navy-700 to-amber-500" />
        <div className="p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-start gap-6">
            {/* Logo */}
            <div className="w-20 h-20 bg-slate-100 border border-slate-200 rounded-xl flex items-center justify-center flex-shrink-0">
              <GraduationCap className="w-10 h-10 text-slate-400" />
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap gap-2 mb-2">
                <span className={cn("inline-flex items-center px-2 py-0.5 text-xs font-medium border rounded-md", getCollegeTypeBadgeColor(college.type))}>
                  {getCollegeTypeLabel(college.type)}
                </span>
                <Badge variant="default">{getCategoryLabel(college.category)}</Badge>
                {college.naacGrade && <Badge variant="info">NAAC {college.naacGrade}</Badge>}
                {college.nbaAccredited && <Badge variant="success">NBA Accredited</Badge>}
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-2 leading-tight">
                {college.name}
              </h1>

              <div className="flex flex-wrap items-center gap-4 text-sm text-slate-600">
                <span className="flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-slate-400" />
                  {college.city}, {college.state}
                </span>
                {college.established && (
                  <span className="flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-slate-400" />
                    Est. {college.established}
                  </span>
                )}
                {college.ranking && (
                  <span className="flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-slate-400" />
                    NIRF #{college.ranking}
                  </span>
                )}
                {college.overallRating && (
                  <StarRating rating={college.overallRating} size="sm" />
                )}
              </div>

              {college.affiliation && (
                <p className="text-xs text-slate-500 mt-2 flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5" />
                  {college.affiliation}
                </p>
              )}
            </div>

            {/* Action buttons */}
            <div className="flex sm:flex-col gap-2 sm:items-stretch">
              <Button
                variant={saved ? "secondary" : "primary"}
                size="sm"
                loading={savingState === "loading"}
                onClick={handleSave}
                className="flex-1 sm:flex-none"
              >
                <Bookmark className={cn("w-4 h-4", saved && "fill-current")} />
                {saved ? "Saved" : "Save"}
              </Button>
              <Link href={`/compare?id=${college.id}`} className="flex-1 sm:flex-none">
                <Button variant="outline" size="sm" className="w-full">
                  <GitCompare className="w-4 h-4" />
                  Compare
                </Button>
              </Link>
              {college.website && (
                <a href={college.website} target="_blank" rel="noopener noreferrer" className="flex-1 sm:flex-none">
                  <Button variant="ghost" size="sm" className="w-full">
                    <Globe className="w-4 h-4" />
                    Website
                  </Button>
                </a>
              )}
            </div>
          </div>

          {/* Quick stats row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-slate-200">
            {[
              { label: "Avg Package", value: formatLPA(college.avgPackage), icon: TrendingUp, color: "text-emerald-600" },
              { label: "Annual Fees", value: formatCurrency(college.totalFees, true), icon: BookOpen, color: "text-blue-600" },
              { label: "Total Reviews", value: `${college.reviewCount}`, icon: Star, color: "text-amber-600" },
              { label: "Overall Rating", value: college.overallRating ? `${college.overallRating}/5` : "N/A", icon: Award, color: "text-purple-600" },
            ].map((stat) => (
              <div key={stat.label} className="text-center sm:text-left">
                <div className="flex items-center justify-center sm:justify-start gap-1.5 mb-1">
                  <stat.icon className={cn("w-4 h-4", stat.color)} />
                  <span className="text-xs text-slate-500">{stat.label}</span>
                </div>
                <p className="font-bold text-lg text-slate-900">{stat.value}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Tab navigation */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
        <div className="flex border-b border-slate-200 overflow-x-auto">
          {TABS.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={cn(
                "flex-shrink-0 px-5 py-3.5 text-sm font-medium transition-colors border-b-2",
                activeTab === tab
                  ? "border-navy-700 text-navy-900 bg-navy-50/50"
                  : "border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50"
              )}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="p-6">
          {activeTab === "Overview" && <OverviewTab college={college} />}
          {activeTab === "Courses" && <CoursesTab courses={college.courses} />}
          {activeTab === "Placements" && <PlacementsTab stats={college.placementStats} college={college} />}
          {activeTab === "Reviews" && <ReviewsTab reviews={college.reviews} college={college} />}
        </div>
      </div>
    </div>
  );
}

// ─── Overview Tab ─────────────────────────────────────────────────────────────
function OverviewTab({ college }: { college: CollegeWithRelations }) {
  return (
    <div className="space-y-8">
      {/* About */}
      {college.description && (
        <div>
          <h2 className="font-semibold text-slate-900 mb-3 text-lg">About</h2>
          <p className="text-slate-600 leading-relaxed">{college.description}</p>
        </div>
      )}

      {/* Highlights */}
      {college.highlights.length > 0 && (
        <div>
          <h2 className="font-semibold text-slate-900 mb-4 text-lg">Key Highlights</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {college.highlights.map((h) => (
              <div key={h.id} className="bg-slate-50 rounded-xl p-4 text-center border border-slate-100">
                <div className="text-xl font-bold text-navy-900 mb-1">{h.value}</div>
                <div className="text-xs text-slate-500">{h.label}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Ratings breakdown */}
      {college.overallRating && (
        <div>
          <h2 className="font-semibold text-slate-900 mb-4 text-lg">Ratings</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              { label: "Overall", value: college.overallRating },
              { label: "Faculty", value: college.facultyRating },
              { label: "Infrastructure", value: college.infrastructureRating },
              { label: "Placements", value: college.placementRating },
            ].map((r) =>
              r.value ? (
                <div key={r.label} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                  <span className="text-sm text-slate-600">{r.label}</span>
                  <div className="flex items-center gap-3">
                    <div className="w-28 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-amber-400 rounded-full"
                        style={{ width: `${(r.value / 5) * 100}%` }}
                      />
                    </div>
                    <span className="text-sm font-semibold text-slate-900 w-8">{r.value.toFixed(1)}</span>
                  </div>
                </div>
              ) : null
            )}
          </div>
        </div>
      )}

      {/* Facilities */}
      {college.facilities.length > 0 && (
        <div>
          <h2 className="font-semibold text-slate-900 mb-4 text-lg">Facilities</h2>
          <div className="flex flex-wrap gap-2">
            {college.facilities.map((f) => (
              <span
                key={f.id}
                className={cn(
                  "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm border",
                  f.available
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-slate-100 text-slate-500 border-slate-200 line-through"
                )}
              >
                {f.available ? (
                  <CheckCircle className="w-3.5 h-3.5" />
                ) : (
                  <XCircle className="w-3.5 h-3.5" />
                )}
                {f.name}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Contact */}
      {(college.website || college.phone || college.email) && (
        <div>
          <h2 className="font-semibold text-slate-900 mb-4 text-lg">Contact</h2>
          <div className="flex flex-col gap-2">
            {college.website && (
              <a href={college.website} target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-2 text-sm text-navy-700 hover:underline">
                <Globe className="w-4 h-4" />{college.website}
              </a>
            )}
            {college.phone && (
              <span className="flex items-center gap-2 text-sm text-slate-600">
                <Phone className="w-4 h-4 text-slate-400" />{college.phone}
              </span>
            )}
            {college.email && (
              <a href={`mailto:${college.email}`}
                className="flex items-center gap-2 text-sm text-navy-700 hover:underline">
                <Mail className="w-4 h-4" />{college.email}
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Courses Tab ──────────────────────────────────────────────────────────────
function CoursesTab({ courses }: { courses: CollegeWithRelations["courses"] }) {
  if (!courses.length) {
    return <p className="text-slate-500 text-sm">No course information available.</p>;
  }

  const grouped = courses.reduce<Record<string, typeof courses>>((acc, course) => {
    const key = course.degree;
    if (!acc[key]) acc[key] = [];
    acc[key].push(course);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      {Object.entries(grouped).map(([degree, degCourses]) => (
        <div key={degree}>
          <h3 className="font-semibold text-slate-800 mb-3 flex items-center gap-2">
            <GraduationCap className="w-4 h-4 text-navy-600" />
            {degree}
          </h3>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="text-left px-4 py-3 font-medium text-slate-600">Course</th>
                  <th className="text-right px-4 py-3 font-medium text-slate-600">Duration</th>
                  <th className="text-right px-4 py-3 font-medium text-slate-600">Seats</th>
                  <th className="text-right px-4 py-3 font-medium text-slate-600">Total Fees</th>
                  {degCourses.some((c) => c.cutoffRank) && (
                    <th className="text-right px-4 py-3 font-medium text-slate-600">Cutoff</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {degCourses.map((course) => (
                  <tr key={course.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3 font-medium text-slate-900">{course.name}</td>
                    <td className="px-4 py-3 text-right text-slate-600">{course.duration}y</td>
                    <td className="px-4 py-3 text-right text-slate-600">
                      {course.totalSeats ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-slate-900">
                      {course.fees ? formatCurrency(course.fees, true) : "—"}
                    </td>
                    {degCourses.some((c) => c.cutoffRank) && (
                      <td className="px-4 py-3 text-right text-slate-600">
                        {course.cutoffRank ? `#${course.cutoffRank.toLocaleString()}` : "—"}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Placements Tab ───────────────────────────────────────────────────────────
function PlacementsTab({
  stats,
  college,
}: {
  stats: CollegeWithRelations["placementStats"];
  college: CollegeWithRelations;
}) {
  if (!stats.length) {
    return <p className="text-slate-500 text-sm">No placement data available.</p>;
  }

  const latest = stats[0];

  return (
    <div className="space-y-8">
      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: "Avg Package", value: formatLPA(latest.avgPackage) },
          { label: "Highest Package", value: formatLPA(latest.highestPackage) },
          { label: "Median Package", value: formatLPA(latest.medianPackage) },
          { label: "Placement Rate", value: formatPercent(latest.placementRate) },
        ].map((s) => (
          <div key={s.label} className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-center">
            <div className="text-xl font-bold text-navy-900 mb-1">{s.value}</div>
            <div className="text-xs text-slate-500">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Year-by-year */}
      <div>
        <h3 className="font-semibold text-slate-800 mb-4">Year-wise Placement Data</h3>
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="text-left px-4 py-3 font-medium text-slate-600">Year</th>
                <th className="text-right px-4 py-3 font-medium text-slate-600">Avg Package</th>
                <th className="text-right px-4 py-3 font-medium text-slate-600">Highest</th>
                <th className="text-right px-4 py-3 font-medium text-slate-600">Rate</th>
                <th className="text-right px-4 py-3 font-medium text-slate-600">Placed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {stats.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-900">{s.year}</td>
                  <td className="px-4 py-3 text-right font-medium text-emerald-700">{formatLPA(s.avgPackage)}</td>
                  <td className="px-4 py-3 text-right text-slate-600">{formatLPA(s.highestPackage)}</td>
                  <td className="px-4 py-3 text-right">
                    <span className={cn("font-medium", s.placementRate >= 90 ? "text-emerald-600" : s.placementRate >= 75 ? "text-amber-600" : "text-red-500")}>
                      {formatPercent(s.placementRate)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right text-slate-600">
                    {s.placed ?? "—"}{s.totalStudents ? ` / ${s.totalStudents}` : ""}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Top recruiters */}
      {latest.topRecruiters?.length > 0 && (
        <div>
          <h3 className="font-semibold text-slate-800 mb-3">Top Recruiters ({latest.year})</h3>
          <div className="flex flex-wrap gap-2">
            {latest.topRecruiters.map((company) => (
              <span
                key={company}
                className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-sm font-medium text-slate-700 shadow-sm"
              >
                {company}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Reviews Tab ──────────────────────────────────────────────────────────────
function ReviewsTab({
  reviews,
  college,
}: {
  reviews: CollegeWithRelations["reviews"];
  college: CollegeWithRelations;
}) {
  if (!reviews.length) {
    return (
      <div className="text-center py-8">
        <Star className="w-10 h-10 text-slate-300 mx-auto mb-3" />
        <p className="text-slate-600 font-medium">No reviews yet</p>
        <p className="text-slate-500 text-sm mt-1">Be the first to review this college.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {reviews.map((review) => (
        <div key={review.id} className="border border-slate-200 rounded-xl p-5">
          <div className="flex items-start justify-between gap-4 mb-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-navy-900 rounded-full flex items-center justify-center flex-shrink-0">
                <Users className="w-4 h-4 text-white" />
              </div>
              <div>
                <p className="text-sm font-medium text-slate-900">
                  {review.user.name ?? "Anonymous Student"}
                </p>
                {(review.program || review.batch) && (
                  <p className="text-xs text-slate-500">
                    {review.program}{review.batch ? `, Class of ${review.batch}` : ""}
                  </p>
                )}
              </div>
            </div>
            <StarRating rating={review.overallRating} size="sm" />
          </div>

          {review.title && (
            <h4 className="font-semibold text-slate-800 mb-1">{review.title}</h4>
          )}
          <p className="text-slate-600 text-sm leading-relaxed">{review.body}</p>

          {(review.pros || review.cons) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4 pt-4 border-t border-slate-100">
              {review.pros && (
                <div>
                  <p className="text-xs font-semibold text-emerald-600 mb-1">👍 Pros</p>
                  <p className="text-xs text-slate-600">{review.pros}</p>
                </div>
              )}
              {review.cons && (
                <div>
                  <p className="text-xs font-semibold text-red-500 mb-1">👎 Cons</p>
                  <p className="text-xs text-slate-600">{review.cons}</p>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-2 mt-3">
            {review.facultyRating && (
              <span className="text-xs text-slate-500 bg-slate-50 border border-slate-100 px-2 py-1 rounded">
                Faculty: {review.facultyRating}/5
              </span>
            )}
            {review.infrastructureRating && (
              <span className="text-xs text-slate-500 bg-slate-50 border border-slate-100 px-2 py-1 rounded">
                Infra: {review.infrastructureRating}/5
              </span>
            )}
            {review.placementRating && (
              <span className="text-xs text-slate-500 bg-slate-50 border border-slate-100 px-2 py-1 rounded">
                Placement: {review.placementRating}/5
              </span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
