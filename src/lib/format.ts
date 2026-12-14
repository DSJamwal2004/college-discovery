import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** ₹ amounts in Indian notation. compact: ₹2.5 L, ₹1.2 Cr */
export function inr(amount: number | null | undefined, compact = true): string {
  if (amount == null) return "Not available";
  if (compact) {
    if (amount >= 1e7) return `₹${trim(amount / 1e7)} Cr`;
    if (amount >= 1e5) return `₹${trim(amount / 1e5)} L`;
  }
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount);
}

function trim(n: number) {
  return n.toFixed(2).replace(/\.?0+$/, "");
}

export function plural(n: number, one: string, many = `${one}s`) {
  return `${n.toLocaleString("en-IN")} ${n === 1 ? one : many}`;
}

export function formatDate(d: Date | string | null | undefined): string {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export function hostname(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}
