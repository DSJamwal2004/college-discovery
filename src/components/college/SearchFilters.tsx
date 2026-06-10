// src/components/college/SearchFilters.tsx
"use client";

import { useCallback, useTransition } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { Input, Select, Button } from "@/components/ui";

const CATEGORIES = [
  { value: "", label: "All Categories" },
  { value: "ENGINEERING", label: "Engineering" },
  { value: "MANAGEMENT", label: "Management" },
  { value: "MEDICAL", label: "Medical" },
  { value: "LAW", label: "Law" },
  { value: "ARTS", label: "Arts & Humanities" },
  { value: "SCIENCE", label: "Science" },
  { value: "COMMERCE", label: "Commerce" },
  { value: "DESIGN", label: "Design" },
];

const TYPES = [
  { value: "", label: "All Types" },
  { value: "GOVERNMENT", label: "Government" },
  { value: "PRIVATE", label: "Private" },
  { value: "DEEMED", label: "Deemed University" },
  { value: "AUTONOMOUS", label: "Autonomous" },
];

const STATES = [
  { value: "", label: "All States" },
  { value: "Maharashtra", label: "Maharashtra" },
  { value: "Karnataka", label: "Karnataka" },
  { value: "Tamil Nadu", label: "Tamil Nadu" },
  { value: "Delhi", label: "Delhi" },
  { value: "Gujarat", label: "Gujarat" },
  { value: "Rajasthan", label: "Rajasthan" },
  { value: "West Bengal", label: "West Bengal" },
  { value: "Punjab", label: "Punjab" },
  { value: "Uttar Pradesh", label: "Uttar Pradesh" },
  { value: "Odisha", label: "Odisha" },
  { value: "Andhra Pradesh", label: "Andhra Pradesh" },
  { value: "Telangana", label: "Telangana" },
  { value: "Madhya Pradesh", label: "Madhya Pradesh" },
  { value: "Haryana", label: "Haryana" },
];

const SORT_OPTIONS = [
  { value: "ranking", label: "NIRF Ranking" },
  { value: "overallRating", label: "Highest Rated" },
  { value: "avgPackage", label: "Avg Package" },
  { value: "totalFees", label: "Fees: Low to High" },
  { value: "name", label: "Name A–Z" },
];

export function SearchFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();

  const createQueryString = useCallback(
    (updates: Record<string, string>) => {
      const params = new URLSearchParams(searchParams.toString());
      Object.entries(updates).forEach(([key, value]) => {
        if (value) {
          params.set(key, value);
        } else {
          params.delete(key);
        }
      });
      // Reset to page 1 on filter change
      params.set("page", "1");
      return params.toString();
    },
    [searchParams]
  );

  const updateFilter = (key: string, value: string) => {
    startTransition(() => {
      router.push(`${pathname}?${createQueryString({ [key]: value })}`);
    });
  };

  const clearAll = () => {
    startTransition(() => {
      router.push(pathname);
    });
  };

  const hasFilters =
    searchParams.get("query") ||
    searchParams.get("category") ||
    searchParams.get("type") ||
    searchParams.get("state") ||
    searchParams.get("minRating") ||
    searchParams.get("maxFees");

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-slate-700 font-semibold">
          <SlidersHorizontal className="w-4 h-4" />
          <span>Filters</span>
        </div>
        {hasFilters && (
          <button
            onClick={clearAll}
            className="text-xs text-red-600 hover:text-red-700 flex items-center gap-1 font-medium"
          >
            <X className="w-3 h-3" />
            Clear all
          </button>
        )}
      </div>

      {/* Search */}
      <div>
        <Input
          placeholder="Search colleges, cities..."
          leftIcon={<Search className="w-4 h-4" />}
          defaultValue={searchParams.get("query") ?? ""}
          onChange={(e) => {
            const val = e.target.value;
            // Debounce-like: trigger on clearing or every 2+ chars
            if (val.length === 0 || val.length >= 2) {
              updateFilter("query", val);
            }
          }}
        />
      </div>

      {/* Category */}
      <div>
        <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 block">
          Category
        </label>
        <Select
          value={searchParams.get("category") ?? ""}
          onChange={(e) => updateFilter("category", e.target.value)}
        >
          {CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </Select>
      </div>

      {/* Type */}
      <div>
        <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 block">
          College Type
        </label>
        <Select
          value={searchParams.get("type") ?? ""}
          onChange={(e) => updateFilter("type", e.target.value)}
        >
          {TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </Select>
      </div>

      {/* State */}
      <div>
        <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 block">
          State
        </label>
        <Select
          value={searchParams.get("state") ?? ""}
          onChange={(e) => updateFilter("state", e.target.value)}
        >
          {STATES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </Select>
      </div>

      {/* Min Rating */}
      <div>
        <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 block">
          Minimum Rating
        </label>
        <Select
          value={searchParams.get("minRating") ?? ""}
          onChange={(e) => updateFilter("minRating", e.target.value)}
        >
          <option value="">Any Rating</option>
          <option value="4.5">4.5+ Excellent</option>
          <option value="4">4.0+ Very Good</option>
          <option value="3.5">3.5+ Good</option>
          <option value="3">3.0+ Average</option>
        </Select>
      </div>

      {/* Max Fees */}
      <div>
        <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 block">
          Max Annual Fees
        </label>
        <Select
          value={searchParams.get("maxFees") ?? ""}
          onChange={(e) => updateFilter("maxFees", e.target.value)}
        >
          <option value="">Any Fees</option>
          <option value="50000">Under ₹50K</option>
          <option value="100000">Under ₹1L</option>
          <option value="200000">Under ₹2L</option>
          <option value="500000">Under ₹5L</option>
          <option value="1000000">Under ₹10L</option>
          <option value="2000000">Under ₹20L</option>
        </Select>
      </div>

      {/* Sort */}
      <div className="pt-2 border-t border-slate-200">
        <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 block">
          Sort By
        </label>
        <Select
          value={searchParams.get("sortBy") ?? "ranking"}
          onChange={(e) => updateFilter("sortBy", e.target.value)}
        >
          {SORT_OPTIONS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </Select>
      </div>
    </div>
  );
}
