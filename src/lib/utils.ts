// src/lib/utils.ts
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number | null | undefined, compact = false): string {
  if (amount == null) return "N/A";

  if (compact) {
    if (amount >= 10000000) {
      return `₹${(amount / 10000000).toFixed(1)} Cr`;
    }
    if (amount >= 100000) {
      return `₹${(amount / 100000).toFixed(1)} L`;
    }
    if (amount >= 1000) {
      return `₹${(amount / 1000).toFixed(0)}K`;
    }
  }

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatLPA(amount: number | null | undefined): string {
  if (amount == null) return "N/A";
  const lpa = amount / 100000;
  return `₹${lpa.toFixed(1)} LPA`;
}

export function formatRating(rating: number | null | undefined): string {
  if (rating == null) return "N/A";
  return rating.toFixed(1);
}

export function formatNumber(n: number | null | undefined): string {
  if (n == null) return "N/A";
  return new Intl.NumberFormat("en-IN").format(n);
}

export function formatPercent(n: number | null | undefined): string {
  if (n == null) return "N/A";
  return `${n.toFixed(0)}%`;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function truncate(text: string, length: number): string {
  if (text.length <= length) return text;
  return text.slice(0, length).trimEnd() + "…";
}

export function getCollegeTypeLabel(type: string): string {
  const labels: Record<string, string> = {
    GOVERNMENT: "Government",
    PRIVATE: "Private",
    DEEMED: "Deemed University",
    AUTONOMOUS: "Autonomous",
  };
  return labels[type] ?? type;
}

export function getCategoryLabel(category: string): string {
  const labels: Record<string, string> = {
    ENGINEERING: "Engineering",
    MANAGEMENT: "Management",
    MEDICAL: "Medical",
    LAW: "Law",
    ARTS: "Arts",
    SCIENCE: "Science",
    COMMERCE: "Commerce",
    DESIGN: "Design",
    PHARMACY: "Pharmacy",
    HOTEL_MANAGEMENT: "Hotel Management",
  };
  return labels[category] ?? category;
}

export function getRatingColor(rating: number | null): string {
  if (!rating) return "text-slate-400";
  if (rating >= 4.5) return "text-emerald-600";
  if (rating >= 4.0) return "text-green-600";
  if (rating >= 3.5) return "text-amber-600";
  return "text-red-500";
}

export function getCollegeTypeBadgeColor(type: string): string {
  const colors: Record<string, string> = {
    GOVERNMENT: "bg-blue-50 text-blue-700 border-blue-200",
    PRIVATE: "bg-purple-50 text-purple-700 border-purple-200",
    DEEMED: "bg-amber-50 text-amber-700 border-amber-200",
    AUTONOMOUS: "bg-green-50 text-green-700 border-green-200",
  };
  return colors[type] ?? "bg-slate-50 text-slate-700 border-slate-200";
}
