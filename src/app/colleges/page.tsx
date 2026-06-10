// src/app/colleges/page.tsx
import { Suspense } from "react";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { collegeSearchSchema } from "@/lib/validators";
import { SearchFilters } from "@/components/college/SearchFilters";
import { CollegeGrid } from "@/components/college/CollegeGrid";
import { CompareBar } from "@/components/compare/CompareBar";
import { CollegeCardSkeleton } from "@/components/college/CollegeCard";
import type { Prisma } from "@prisma/client";
import type { CollegeListItem, PaginatedResult } from "@/types";

export const metadata: Metadata = {
  title: "Browse Colleges",
  description: "Search and filter India's top colleges by category, type, location, fees, and more.",
};

interface PageProps {
  searchParams: Record<string, string | string[] | undefined>;
}

async function fetchColleges(
  searchParams: Record<string, string | string[] | undefined>
): Promise<PaginatedResult<CollegeListItem>> {
  const flat: Record<string, string> = {};
  for (const [k, v] of Object.entries(searchParams)) {
    if (v != null) flat[k] = Array.isArray(v) ? v[0] : v;
  }

  const parsed = collegeSearchSchema.safeParse(flat);
  if (!parsed.success) {
    return { data: [], total: 0, page: 1, limit: 12, totalPages: 0 };
  }

  const { query, category, type, state, minRating, maxFees, sortBy, sortOrder, page, limit } =
    parsed.data;

  const where: Prisma.CollegeWhereInput = {};

  if (query?.trim()) {
    const q = query.trim();
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { shortName: { contains: q, mode: "insensitive" } },
      { city: { contains: q, mode: "insensitive" } },
      { state: { contains: q, mode: "insensitive" } },
      { affiliation: { contains: q, mode: "insensitive" } },
    ];
  }
  if (category) where.category = category as Prisma.EnumCollegeCategoryFilter["equals"];
  if (type) where.type = type as Prisma.EnumCollegeTypeFilter["equals"];
  if (state) where.state = { equals: state, mode: "insensitive" };
  if (minRating != null) where.overallRating = { gte: minRating };
  if (maxFees != null) where.totalFees = { lte: maxFees };

  const orderBy: Prisma.CollegeOrderByWithRelationInput =
    sortBy === "overallRating" ? { overallRating: "desc" }
    : sortBy === "avgPackage" ? { avgPackage: sortOrder === "asc" ? "asc" : "desc" }
    : sortBy === "totalFees" ? { totalFees: "asc" }
    : sortBy === "name" ? { name: "asc" }
    : { ranking: "asc" };

  const skip = (page - 1) * limit;

  const select = {
    id: true, name: true, slug: true, shortName: true, logo: true,
    city: true, state: true, type: true, category: true,
    ranking: true, overallRating: true, totalFees: true, avgPackage: true,
    reviewCount: true, naacGrade: true, established: true,
    acceptanceRate: true, highestPackage: true, description: true,
  } as const;

  const [data, total] = await Promise.all([
    db.college.findMany({ where, orderBy, skip, take: limit, select }),
    db.college.count({ where }),
  ]);

  return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
}

export default async function CollegesPage({ searchParams }: PageProps) {
  const result = await fetchColleges(searchParams);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Browse Colleges</h1>
        <p className="text-slate-500 text-sm mt-1">
          Discover India's top colleges — filter by category, type, location, and more.
        </p>
      </div>

      <div className="flex gap-8">
        {/* Sidebar filters */}
        <aside className="hidden lg:block w-64 flex-shrink-0">
          <div className="sticky top-24 bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
            <Suspense fallback={<div className="animate-pulse space-y-3">{[...Array(6)].map((_, i) => <div key={i} className="h-8 bg-slate-100 rounded" />)}</div>}>
              <SearchFilters />
            </Suspense>
          </div>
        </aside>

        {/* Main content */}
        <div className="flex-1 min-w-0">
          {/* Mobile filter strip */}
          <div className="lg:hidden mb-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
              <Suspense fallback={null}>
                <SearchFilters />
              </Suspense>
            </div>
          </div>

          <Suspense
            fallback={
              <div>
                <div className="h-5 w-40 bg-slate-200 rounded animate-pulse mb-4" />
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                  {[...Array(9)].map((_, i) => <CollegeCardSkeleton key={i} />)}
                </div>
              </div>
            }
          >
            <CollegeGrid result={result} />
          </Suspense>
        </div>
      </div>

      {/* Floating compare bar */}
      <CompareBar />
    </div>
  );
}
