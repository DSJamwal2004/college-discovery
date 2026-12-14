"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { useCompare, COMPARE_MAX } from "./Providers";
import { buttonClass } from "@/components/ui";

export function CompareTray() {
  const { items, remove, clear } = useCompare();
  const path = usePathname();
  if (!items.length || path?.startsWith("/compare")) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-ink bg-ink text-paper animate-rise" role="region" aria-label="Comparison tray">
      <div className="container-page flex items-center gap-3 py-2.5 sm:flex-wrap sm:py-3">
        <span className="eyebrow !text-paper/60">Compare {items.length}/{COMPARE_MAX}</span>
        <ul className="hidden flex-1 flex-wrap gap-2 sm:flex">
          {items.map((i) => (
            <li key={i.id} className="flex items-center gap-1 rounded-full border border-paper/25 py-0.5 pl-3 pr-1 text-sm">
              <span className="max-w-[14rem] truncate">{i.name}</span>
              <button onClick={() => remove(i.id)} className="rounded-full p-1 hover:bg-paper/10" aria-label={`Remove ${i.name}`}>
                <X size={13} />
              </button>
            </li>
          ))}
        </ul>
        <span className="flex-1 sm:hidden" />
        <button onClick={clear} className="text-sm text-paper/70 hover:text-paper">
          Clear
        </button>
        <Link
          href={`/compare?ids=${items.map((i) => i.id).join(",")}`}
          className={buttonClass("secondary", "sm", "!bg-paper !text-ink")}
          aria-disabled={items.length < 2}
        >
          {items.length < 2 ? "Add one more" : "Compare now"}
        </Link>
      </div>
    </div>
  );
}

export function CompareToggle({ item, className }: { item: { id: string; slug: string; name: string }; className?: string }) {
  const { has, toggle, full } = useCompare();
  const on = has(item.id);
  return (
    <button
      type="button"
      onClick={() => toggle(item)}
      disabled={!on && full}
      aria-pressed={on}
      className={buttonClass(on ? "primary" : "secondary", "sm", className)}
      title={!on && full ? `You can compare up to ${COMPARE_MAX} colleges` : undefined}
    >
      {on ? "In comparison" : "Compare"}
    </button>
  );
}
