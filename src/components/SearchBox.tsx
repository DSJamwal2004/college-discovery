"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Search } from "lucide-react";
import { cn } from "@/lib/format";

interface Suggestion {
  kind: string;
  label: string;
  sublabel?: string | null;
  href: string;
}

export function SearchBox({ initial = "", size = "lg", placeholder = "Search a college, course, city or exam" }: { initial?: string; size?: "md" | "lg"; placeholder?: string }) {
  const router = useRouter();
  const [q, setQ] = useState(initial);
  const [items, setItems] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const listId = useId();
  const visible = q.trim().length >= 2 ? items : [];
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/suggest?q=${encodeURIComponent(term)}`, { signal: ctrl.signal });
        const json = await res.json();
        setItems(Array.isArray(json.data) ? json.data : []);
        setActive(-1);
      } catch {
        /* aborted or offline: keep previous suggestions */
      }
    }, 160);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  function submit(e?: React.FormEvent) {
    e?.preventDefault();
    if (active >= 0 && visible[active]) return router.push(visible[active].href);
    router.push(`/discover?q=${encodeURIComponent(q.trim())}`);
  }

  return (
    <div ref={box} className="relative w-full">
      <form onSubmit={submit} role="search" className={cn("flex items-center gap-2 rounded-lg border border-ink/80 bg-white shadow-card focus-within:ring-2 focus-within:ring-pine-100", size === "lg" ? "h-14 pl-4 pr-2" : "h-11 pl-3 pr-1.5")}>
        <Search size={size === "lg" ? 20 : 17} className="shrink-0 text-ink-3" aria-hidden />
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => Math.min(a + 1, visible.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(a - 1, -1));
            } else if (e.key === "Escape") setOpen(false);
          }}
          placeholder={placeholder}
          aria-label="Search"
          role="combobox"
          aria-expanded={open && visible.length > 0}
          aria-controls={listId}
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          aria-autocomplete="list"
          className={cn("min-w-0 flex-1 bg-transparent outline-none placeholder:text-ink-4", size === "lg" ? "text-[17px]" : "text-sm")}
        />
        <button type="submit" className={cn("rounded-md bg-ink font-medium text-paper hover:bg-pine-700", size === "lg" ? "h-10 px-5 text-sm" : "h-8 px-3 text-[13px]")}>
          Search
        </button>
      </form>
      {open && visible.length > 0 ? (
        <ul id={listId} role="listbox" className="absolute inset-x-0 top-full z-30 mt-1 overflow-hidden rounded-lg border border-line bg-white shadow-lift">
          {visible.map((s, i) => (
            <li
              key={`${s.kind}-${s.href}`}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                router.push(s.href);
                setOpen(false);
              }}
              onMouseEnter={() => setActive(i)}
              className={cn("flex cursor-pointer items-baseline gap-3 px-4 py-2.5 text-sm", i === active && "bg-paper-2")}
            >
              <span className="w-16 shrink-0 font-mono text-[10px] uppercase tracking-wider text-ink-4">{s.kind}</span>
              <span className="truncate">{s.label}</span>
              {s.sublabel ? <span className="ml-auto truncate text-xs text-ink-3">{s.sublabel}</span> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
