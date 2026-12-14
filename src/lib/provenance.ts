// Verification-status helpers shared by UI and services.

export type Status = "VERIFIED" | "UNVERIFIED" | "OUTDATED" | "DISPUTED";

/** Verified data older than this is shown as "may be outdated". */
export const STALE_AFTER_DAYS = 365;

export interface Provenance {
  status: Status;
  verifiedAt?: Date | string | null;
  source?: { name: string; url: string; retrievedAt?: Date | string | null; kind?: string } | null;
}

export type EffectiveStatus = Status | "STALE";

export function effectiveStatus(p: Pick<Provenance, "status" | "verifiedAt">, now = new Date()): EffectiveStatus {
  if (p.status !== "VERIFIED") return p.status;
  if (!p.verifiedAt) return "VERIFIED";
  const ageDays = (now.getTime() - new Date(p.verifiedAt).getTime()) / 86_400_000;
  return ageDays > STALE_AFTER_DAYS ? "STALE" : "VERIFIED";
}

export const STATUS_COPY: Record<EffectiveStatus, { label: string; tone: "good" | "warn" | "bad" | "muted"; help: string }> = {
  VERIFIED: { label: "Verified", tone: "good", help: "Checked against the cited official source." },
  STALE: { label: "Verified, may be outdated", tone: "warn", help: "Verified more than a year ago. Confirm on the official site." },
  UNVERIFIED: { label: "Unverified", tone: "warn", help: "Not yet checked against an official source. Confirm before relying on it." },
  OUTDATED: { label: "Outdated", tone: "bad", help: "Known to be out of date." },
  DISPUTED: { label: "Disputed", tone: "bad", help: "A report or check contradicts this value." },
};

/** Academic year string for a date: Jul–Jun cycle, e.g. 2026-12 → "2026-27". */
export function academicYearOf(d = new Date()): string {
  const y = d.getMonth() >= 6 ? d.getFullYear() : d.getFullYear() - 1;
  return `${y}-${String((y + 1) % 100).padStart(2, "0")}`;
}
