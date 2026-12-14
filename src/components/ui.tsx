import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn, formatDate, hostname, inr } from "@/lib/format";
import { effectiveStatus, STATUS_COPY, type Status } from "@/lib/provenance";

type Variant = "primary" | "secondary" | "ghost" | "danger";
const VARIANTS: Record<Variant, string> = {
  primary: "bg-ink text-paper hover:bg-pine-700 border border-ink hover:border-pine-700",
  secondary: "bg-white/60 text-ink border border-line hover:border-ink-3 hover:bg-white",
  ghost: "text-ink-2 hover:text-ink hover:bg-paper-2 border border-transparent",
  danger: "bg-brick-600 text-white border border-brick-600 hover:bg-brick-700",
};
const SIZES = { sm: "h-8 px-3 text-[13px]", md: "h-10 px-4 text-sm", lg: "h-12 px-5 text-[15px]" };

export function buttonClass(variant: Variant = "primary", size: keyof typeof SIZES = "md", className?: string) {
  return cn(
    "inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap",
    VARIANTS[variant],
    SIZES[size],
    className,
  );
}

export function Button({ variant = "primary", size = "md", className, ...props }: ComponentProps<"button"> & { variant?: Variant; size?: keyof typeof SIZES }) {
  return <button {...props} className={buttonClass(variant, size, className)} />;
}

export function ButtonLink({ variant = "primary", size = "md", className, ...props }: ComponentProps<typeof Link> & { variant?: Variant; size?: keyof typeof SIZES }) {
  return <Link {...props} className={buttonClass(variant, size, className)} />;
}

export function Card({ className, ...props }: ComponentProps<"div">) {
  return <div {...props} className={cn("rounded-lg border border-line bg-white/55 shadow-card", className)} />;
}

export function Chip({ children, tone = "plain", className }: { children: ReactNode; tone?: "plain" | "good" | "warn" | "bad" | "ink"; className?: string }) {
  const tones = {
    plain: "border-line bg-paper-2/70 text-ink-2",
    good: "border-pine-100 bg-pine-50 text-pine-700",
    warn: "border-ochre-100 bg-ochre-50 text-ochre-700",
    bad: "border-brick-100 bg-brick-50 text-brick-700",
    ink: "border-ink bg-ink text-paper",
  };
  return <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs leading-5", tones[tone], className)}>{children}</span>;
}

const TONE_STYLE = {
  good: "text-pine-700 border-pine-500/50 bg-pine-50",
  warn: "text-ochre-700 border-ochre-500/40 bg-ochre-50",
  bad: "text-brick-700 border-brick-500/40 bg-brick-50",
  muted: "text-ink-3 border-line bg-paper-2",
};

/** Provenance stamp: tells the reader whether a value was checked against an official source. */
export function StatusBadge({
  status,
  verifiedAt,
  source,
  compact,
  className,
}: {
  status: Status | string;
  verifiedAt?: Date | string | null;
  source?: { name: string; url: string; retrievedAt?: Date | string | null } | null;
  compact?: boolean;
  className?: string;
}) {
  const eff = effectiveStatus({ status: status as Status, verifiedAt: verifiedAt ? new Date(verifiedAt) : null });
  const copy = STATUS_COPY[eff];
  const title = [copy.help, source ? `Source: ${source.name}` : null, source?.retrievedAt ? `Retrieved ${formatDate(source.retrievedAt)}` : null].filter(Boolean).join(" · ");
  const mark = eff === "VERIFIED" ? "✓" : eff === "DISPUTED" || eff === "OUTDATED" ? "!" : "?";
  return (
    <span title={title} className={cn("inline-flex items-center gap-1 rounded-sm border px-1.5 font-mono text-[10.5px] uppercase leading-[18px] tracking-wider", TONE_STYLE[copy.tone], className)}>
      <span aria-hidden>{mark}</span>
      {compact ? <span className="sr-only">{copy.label}</span> : copy.label}
    </span>
  );
}

export function SourceLink({ source }: { source?: { name: string; url: string; retrievedAt?: Date | string | null } | null }) {
  if (!source) return null;
  return (
    <a href={source.url} target="_blank" rel="noopener noreferrer" className="text-xs text-ink-3 link">
      {source.name || hostname(source.url)}
      {source.retrievedAt ? <span className="text-ink-4"> · {formatDate(source.retrievedAt)}</span> : null}
    </a>
  );
}

/** A money figure that is explicit about estimation and unavailability. */
export function Money({ value, estimated, suffix, className }: { value: number | null | undefined; estimated?: boolean; suffix?: string; className?: string }) {
  if (value == null) return <span className={cn("text-ink-4", className)}>Not available</span>;
  return (
    <span className={cn("num", className)} title={estimated ? "Estimated: total programme fee divided by duration" : undefined}>
      {estimated ? "≈" : ""}
      {inr(value)}
      {suffix ? <span className="text-ink-3 font-sans text-xs">{suffix}</span> : null}
    </span>
  );
}

export function Unknown({ children = "Not available" }: { children?: ReactNode }) {
  return <span className="text-ink-4 italic">{children}</span>;
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-line px-6 py-12 text-center">
      <p className="font-display text-xl">{title}</p>
      {children ? <div className="mx-auto mt-2 max-w-md text-sm text-ink-3">{children}</div> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-md bg-paper-3/70", className)} />;
}

export function SectionTitle({ eyebrow, title, children, id }: { eyebrow?: string; title: string; children?: ReactNode; id?: string }) {
  return (
    <div id={id} className="mb-4 scroll-mt-24">
      {eyebrow ? <p className="eyebrow mb-1">{eyebrow}</p> : null}
      <h2 className="text-2xl">{title}</h2>
      {children ? <p className="mt-1 max-w-2xl text-sm text-ink-3">{children}</p> : null}
    </div>
  );
}

export function Field({ label, hint, error, children, htmlFor }: { label: string; hint?: string; error?: string; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="space-y-1">
      <label htmlFor={htmlFor} className="block text-[13px] font-medium text-ink-2">
        {label}
      </label>
      {children}
      {error ? <p className="text-xs text-brick-600">{error}</p> : hint ? <p className="text-xs text-ink-4">{hint}</p> : null}
    </div>
  );
}

export function Notice({ tone = "plain", children, className }: { tone?: "plain" | "warn" | "bad" | "good"; children: ReactNode; className?: string }) {
  const t = { plain: "border-line bg-paper-2/60", warn: "border-ochre-100 bg-ochre-50 text-ochre-700", bad: "border-brick-100 bg-brick-50 text-brick-700", good: "border-pine-100 bg-pine-50 text-pine-800" };
  return <div className={cn("rounded-md border px-4 py-3 text-sm", t[tone], className)}>{children}</div>;
}

export function NirfMark({ rank, category, year }: { rank: number; category: string; year: number }) {
  return (
    <span className="inline-flex items-baseline gap-1 rounded-sm border border-ink/80 px-1.5 py-px text-[11px] leading-4" title={`NIRF ${year}, ${category} category. Ranks from different categories are not comparable.`}>
      <span className="font-mono uppercase tracking-wider text-ink-3">NIRF {category === "Engineering" ? "Engg" : category === "Management" ? "Mgmt" : category} {year}</span>
      <span className="num font-semibold">#{rank}</span>
    </span>
  );
}
