// src/components/college/CollegeGrid.tsx
"use client";

import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { CollegeCard, CollegeCardSkeleton } from "@/components/college/CollegeCard";
import { EmptyState, Button } from "@/components/ui";
import { useCompare } from "@/hooks/useCompare";
import { School, ChevronLeft, ChevronRight } from "lucide-react";
import type { CollegeListItem, PaginatedResult } from "@/types";

interface CollegeGridProps {
  result: PaginatedResult<CollegeListItem>;
  loading?: boolean;
}

export function CollegeGrid({ result, loading }: CollegeGridProps) {
  const { data: session } = useSession();
  const router = useRouter();
  const { compareIds, toggle: toggleCompare } = useCompare();
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [loadingSaved, setLoadingSaved] = useState(false);

  // Load saved colleges
  useEffect(() => {
    if (!session?.user?.id) {
      setSavedIds(new Set());
      return;
    }
    setLoadingSaved(true);
    fetch("/api/saved")
      .then((r) => r.json())
      .then((data: CollegeListItem[]) => {
        setSavedIds(new Set(data.map((c) => c.id)));
      })
      .catch(() => {})
      .finally(() => setLoadingSaved(false));
  }, [session?.user?.id]);

  const handleSave = async (collegeId: string) => {
    if (!session) {
      router.push("/login");
      return;
    }

    const isSaved = savedIds.has(collegeId);

    if (isSaved) {
      setSavedIds((prev) => {
        const next = new Set(prev);
        next.delete(collegeId);
        return next;
      });
      await fetch(`/api/saved?collegeId=${collegeId}`, { method: "DELETE" });
    } else {
      setSavedIds((prev) => new Set(prev).add(collegeId));
      await fetch("/api/saved", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ collegeId }),
      });
    }
  };

  if (loading) {
    return (
      <div>
        <div className="text-sm text-slate-500 mb-4 animate-pulse">Loading colleges...</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {[...Array(9)].map((_, i) => (
            <CollegeCardSkeleton key={i} />
          ))}
        </div>
      </div>
    );
  }

  if (!result.data.length) {
    return (
      <EmptyState
        icon={<School className="w-8 h-8" />}
        title="No colleges found"
        description="Try adjusting your filters or search query to find more results."
        action={
          <Button variant="outline" onClick={() => router.push("/colleges")}>
            Clear filters
          </Button>
        }
      />
    );
  }

  const { data, total, page, limit, totalPages } = result;

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-slate-600">
          Showing{" "}
          <span className="font-semibold text-slate-900">
            {(page - 1) * limit + 1}–{Math.min(page * limit, total)}
          </span>{" "}
          of <span className="font-semibold text-slate-900">{total}</span> colleges
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {data.map((college) => (
          <CollegeCard
            key={college.id}
            college={college}
            saved={savedIds.has(college.id)}
            onSave={handleSave}
            inCompare={compareIds.includes(college.id)}
            onCompare={toggleCompare}
            compareDisabled={compareIds.length >= 3}
          />
        ))}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <Pagination page={page} totalPages={totalPages} />
      )}
    </div>
  );
}

function Pagination({ page, totalPages }: { page: number; totalPages: number }) {
  const router = useRouter();

  const goToPage = (p: number) => {
    const url = new URL(window.location.href);
    url.searchParams.set("page", String(p));
    router.push(url.pathname + url.search);
  };

  const pages = Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
    if (totalPages <= 7) return i + 1;
    if (page <= 4) return i + 1;
    if (page >= totalPages - 3) return totalPages - 6 + i;
    return page - 3 + i;
  });

  return (
    <div className="flex items-center justify-center gap-1.5 mt-8">
      <button
        onClick={() => goToPage(page - 1)}
        disabled={page === 1}
        className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>

      {pages.map((p) => (
        <button
          key={p}
          onClick={() => goToPage(p)}
          className={`w-9 h-9 rounded-lg text-sm font-medium transition-colors ${
            p === page
              ? "bg-navy-900 text-white"
              : "border border-slate-200 text-slate-600 hover:bg-slate-50"
          }`}
        >
          {p}
        </button>
      ))}

      <button
        onClick={() => goToPage(page + 1)}
        disabled={page === totalPages}
        className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
      >
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
}
