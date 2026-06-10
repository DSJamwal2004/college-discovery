// src/components/college/CollegeCard.tsx
"use client";

import Link from "next/link";
import { MapPin, Star, TrendingUp, BookOpen, Award, Bookmark, GitCompare } from "lucide-react";
import { Badge, Card, StarRating } from "@/components/ui";
import {
  formatLPA,
  formatCurrency,
  getCollegeTypeLabel,
  getCollegeTypeBadgeColor,
  getCategoryLabel,
  cn,
} from "@/lib/utils";
import type { CollegeListItem } from "@/types";

interface CollegeCardProps {
  college: CollegeListItem;
  saved?: boolean;
  onSave?: (id: string) => void;
  inCompare?: boolean;
  onCompare?: (college: CollegeListItem) => void;
  compareDisabled?: boolean;
}

export function CollegeCard({
  college,
  saved,
  onSave,
  inCompare,
  onCompare,
  compareDisabled,
}: CollegeCardProps) {
  return (
    <Card padding="none" className="group hover:shadow-md transition-shadow duration-200 overflow-hidden flex flex-col">
      {/* Card top accent line */}
      <div className="h-1 bg-gradient-to-r from-navy-800 to-navy-600" />

      <div className="p-5 flex flex-col gap-3 flex-1">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            {/* Logo placeholder */}
            <div className="w-11 h-11 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center flex-shrink-0">
              <BookOpen className="w-5 h-5 text-slate-400" />
            </div>
            <div className="min-w-0">
              <Link
                href={`/colleges/${college.slug}`}
                className="font-semibold text-slate-900 text-sm leading-snug hover:text-navy-700 transition-colors line-clamp-2 group-hover:underline"
              >
                {college.name}
              </Link>
              <div className="flex items-center gap-1 mt-0.5 text-xs text-slate-500">
                <MapPin className="w-3 h-3 flex-shrink-0" />
                <span className="truncate">
                  {college.city}, {college.state}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 flex-shrink-0">
            {onSave && (
              <button
                onClick={(e) => {
                  e.preventDefault();
                  onSave(college.id);
                }}
                title={saved ? "Remove from saved" : "Save college"}
                className={cn(
                  "p-1.5 rounded-md transition-colors",
                  saved
                    ? "text-navy-700 bg-navy-50 hover:bg-navy-100"
                    : "text-slate-400 hover:text-navy-700 hover:bg-slate-100"
                )}
              >
                <Bookmark className={cn("w-4 h-4", saved && "fill-current")} />
              </button>
            )}
            {onCompare && (
              <button
                onClick={(e) => {
                  e.preventDefault();
                  onCompare(college);
                }}
                title={inCompare ? "Remove from compare" : compareDisabled ? "Compare is full (max 3)" : "Add to compare"}
                disabled={compareDisabled && !inCompare}
                className={cn(
                  "p-1.5 rounded-md transition-colors disabled:opacity-40 disabled:cursor-not-allowed",
                  inCompare
                    ? "text-amber-600 bg-amber-50 hover:bg-amber-100"
                    : "text-slate-400 hover:text-amber-600 hover:bg-slate-100"
                )}
              >
                <GitCompare className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Badges */}
        <div className="flex flex-wrap gap-1.5">
          <span className={cn("inline-flex items-center px-2 py-0.5 text-xs font-medium border rounded-md", getCollegeTypeBadgeColor(college.type))}>
            {getCollegeTypeLabel(college.type)}
          </span>
          <Badge variant="default">{getCategoryLabel(college.category)}</Badge>
          {college.naacGrade && (
            <Badge variant="info">NAAC {college.naacGrade}</Badge>
          )}
        </div>

        {/* Key metrics */}
        <div className="grid grid-cols-2 gap-2 pt-1">
          {college.overallRating && (
            <div className="bg-slate-50 rounded-lg p-2.5">
              <div className="flex items-center gap-1 text-xs text-slate-500 mb-1">
                <Star className="w-3 h-3" />
                <span>Rating</span>
              </div>
              <StarRating rating={college.overallRating} size="sm" />
              <p className="text-xs text-slate-400 mt-0.5">{college.reviewCount} reviews</p>
            </div>
          )}

          {college.avgPackage && (
            <div className="bg-slate-50 rounded-lg p-2.5">
              <div className="flex items-center gap-1 text-xs text-slate-500 mb-1">
                <TrendingUp className="w-3 h-3" />
                <span>Avg Package</span>
              </div>
              <p className="font-semibold text-sm text-slate-900">{formatLPA(college.avgPackage)}</p>
              {college.highestPackage && (
                <p className="text-xs text-slate-400">
                  Max: {formatLPA(college.highestPackage)}
                </p>
              )}
            </div>
          )}

          {college.totalFees && (
            <div className="bg-slate-50 rounded-lg p-2.5">
              <div className="flex items-center gap-1 text-xs text-slate-500 mb-1">
                <span className="text-xs">₹</span>
                <span>Annual Fees</span>
              </div>
              <p className="font-semibold text-sm text-slate-900">
                {formatCurrency(college.totalFees, true)}
              </p>
            </div>
          )}

          {college.ranking && (
            <div className="bg-slate-50 rounded-lg p-2.5">
              <div className="flex items-center gap-1 text-xs text-slate-500 mb-1">
                <Award className="w-3 h-3" />
                <span>NIRF Rank</span>
              </div>
              <p className="font-semibold text-sm text-slate-900">#{college.ranking}</p>
              <p className="text-xs text-slate-400">{getCategoryLabel(college.category)}</p>
            </div>
          )}
        </div>

        {/* CTA */}
        <Link
          href={`/colleges/${college.slug}`}
          className="mt-auto text-center text-sm font-medium text-navy-700 hover:text-navy-900 py-2 border border-navy-200 rounded-lg hover:bg-navy-50 transition-colors"
        >
          View Details →
        </Link>
      </div>
    </Card>
  );
}

// Skeleton version
export function CollegeCardSkeleton() {
  return (
    <Card padding="none" className="overflow-hidden">
      <div className="h-1 bg-slate-200" />
      <div className="p-5 flex flex-col gap-3">
        <div className="flex gap-3">
          <div className="w-11 h-11 bg-slate-200 rounded-lg animate-pulse" />
          <div className="flex-1">
            <div className="h-4 bg-slate-200 rounded animate-pulse mb-2" />
            <div className="h-3 bg-slate-200 rounded animate-pulse w-2/3" />
          </div>
        </div>
        <div className="flex gap-2">
          <div className="h-5 w-20 bg-slate-200 rounded animate-pulse" />
          <div className="h-5 w-24 bg-slate-200 rounded animate-pulse" />
        </div>
        <div className="grid grid-cols-2 gap-2">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-16 bg-slate-100 rounded-lg animate-pulse" />
          ))}
        </div>
        <div className="h-9 bg-slate-100 rounded-lg animate-pulse mt-1" />
      </div>
    </Card>
  );
}
