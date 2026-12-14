"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { SlidersHorizontal, X } from "lucide-react";
import { SearchBox } from "@/components/SearchBox";
import { CollegeResult, type Hit } from "@/components/college/CollegeResult";
import { Button, Empty, Skeleton, Notice } from "@/components/ui";
import { STREAMS, STREAM_LABELS, COLLEGE_TYPES, COLLEGE_TYPE_LABELS, LEVELS, LEVEL_LABELS } from "@/lib/taxonomy";
import { cn, inr } from "@/lib/format";

type Facets = { stream: Record<string, number>; state: Record<string, number>; type: Record<string, number>; exam: Record<string, number> };
type Meta = { total: number; page: number; totalPages: number; facets: Facets; sort: string };

const MULTI = ["stream", "level", "spec", "state", "city", "type", "exam"] as const;
const BUDGETS = [100000, 200000, 300000, 500000, 1000000];
const SORTS: [string, string][] = [
  ["relevance", "Best match"],
  ["ranking", "NIRF rank"],
  ["fee_asc", "Lowest fee"],
  ["fee_desc", "Highest fee"],
  ["name", "Name"],
];

export function Discover({ exams, specs, places }: { exams: { slug: string; shortName: string }[]; specs: { key: string; label: string }[]; places: { state: string; city: string }[] }) {
  const router = useRouter();
  const sp = useSearchParams();
  const [drawer, setDrawer] = useState(false);
  const qs = sp.toString();
  // Results are stored with the query they answer; anything else is "loading".
  const [res, setRes] = useState<{ qs: string; hits?: Hit[]; meta?: Meta; error?: string } | null>(null);
  const [lastMeta, setLastMeta] = useState<Meta | null>(null);
  const current = res?.qs === qs ? res : null;
  const hits = current?.hits ?? null;
  const error = current?.error ?? null;
  const meta = current?.meta ?? lastMeta;

  useEffect(() => {
    const ctrl = new AbortController();
    const params = new URLSearchParams(qs);
    params.set("record", "1");
    fetch(`/api/colleges?${params}`, { signal: ctrl.signal })
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok) throw new Error(json.error?.message ?? "Search failed");
        setRes({ qs, hits: json.data, meta: json.meta });
        setLastMeta(json.meta);
      })
      .catch((e) => {
        if (e.name !== "AbortError") setRes({ qs, error: e.message });
      });
    return () => ctrl.abort();
  }, [qs]);

  const values = useCallback((k: string) => sp.getAll(k).flatMap((v) => v.split(",")).filter(Boolean), [sp]);
  const update = useCallback(
    (mut: (p: URLSearchParams) => void) => {
      const p = new URLSearchParams(qs);
      mut(p);
      p.delete("page");
      router.push(`/discover?${p}`, { scroll: false });
    },
    [qs, router],
  );
  const toggle = (k: string, v: string) =>
    update((p) => {
      const cur = values(k);
      const next = cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v];
      p.delete(k);
      if (next.length) p.set(k, next.join(","));
    });
  const setOne = (k: string, v: string | null) => update((p) => (v ? p.set(k, v) : p.delete(k)));

  const active = useMemo(() => {
    const chips: { k: string; v: string; label: string }[] = [];
    for (const k of MULTI)
      for (const v of values(k))
        chips.push({
          k,
          v,
          label:
            k === "stream" ? STREAM_LABELS[v as keyof typeof STREAM_LABELS] ?? v
            : k === "type" ? COLLEGE_TYPE_LABELS[v as keyof typeof COLLEGE_TYPE_LABELS] ?? v
            : k === "level" ? LEVEL_LABELS[v as keyof typeof LEVEL_LABELS] ?? v
            : k === "exam" ? exams.find((e) => e.slug === v)?.shortName ?? v
            : k === "spec" ? specs.find((s) => s.key === v)?.label ?? v
            : v,
        });
    const fee = sp.get("maxAnnualFee");
    if (fee) chips.push({ k: "maxAnnualFee", v: fee, label: `≤ ${inr(Number(fee))}/yr` });
    if (sp.get("ranked")) chips.push({ k: "ranked", v: "1", label: "NIRF-ranked only" });
    return chips;
  }, [values, sp, exams, specs]);

  const states = [...new Set(places.map((p) => p.state))];
  const selectedStates = values("state");
  const cities = places.filter((p) => !selectedStates.length || selectedStates.includes(p.state)).map((p) => p.city);
  const page = meta?.page ?? 1;

  const filters = (
    <div className="space-y-6 text-sm">
      <Group title="Stream">
        {STREAMS.filter((s) => meta?.facets.stream[s] || values("stream").includes(s)).map((s) => (
          <Check key={s} label={STREAM_LABELS[s]} count={meta?.facets.stream[s]} checked={values("stream").includes(s)} onChange={() => toggle("stream", s)} />
        ))}
      </Group>
      <Group title="Course">
        <select className="input" value={values("spec")[0] ?? ""} onChange={(e) => setOne("spec", e.target.value || null)} aria-label="Course">
          <option value="">Any course</option>
          {specs.map((s) => (
            <option key={s.key} value={s.key}>
              {s.label}
            </option>
          ))}
        </select>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {LEVELS.slice(1, 3).map((l) => (
            <Pill key={l} on={values("level").includes(l)} onClick={() => toggle("level", l)}>
              {LEVEL_LABELS[l]}
            </Pill>
          ))}
        </div>
      </Group>
      <Group title="Annual tuition (max)">
        <div className="flex flex-wrap gap-1.5">
          {BUDGETS.map((b) => (
            <Pill key={b} on={sp.get("maxAnnualFee") === String(b)} onClick={() => setOne("maxAnnualFee", sp.get("maxAnnualFee") === String(b) ? null : String(b))}>
              {inr(b)}
            </Pill>
          ))}
        </div>
        <p className="mt-1.5 text-xs text-ink-4">Uses annual tuition where published, otherwise total fee ÷ years. Colleges without fee data are excluded.</p>
      </Group>
      <Group title="State">
        <div className="max-h-48 space-y-0.5 overflow-auto pr-1">
          {states.map((s) => (
            <Check key={s} label={s} count={meta?.facets.state[s]} checked={selectedStates.includes(s)} onChange={() => toggle("state", s)} />
          ))}
        </div>
      </Group>
      {cities.length > 1 ? (
        <Group title="City">
          <select className="input" value={values("city")[0] ?? ""} onChange={(e) => setOne("city", e.target.value || null)} aria-label="City">
            <option value="">Any city</option>
            {[...new Set(cities)].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Group>
      ) : null}
      <Group title="Entrance exam">
        <div className="flex flex-wrap gap-1.5">
          {exams.map((e) => (
            <Pill key={e.slug} on={values("exam").includes(e.slug)} onClick={() => toggle("exam", e.slug)}>
              {e.shortName}
              {meta?.facets.exam[e.slug] ? <span className="text-[10px] opacity-60"> {meta.facets.exam[e.slug]}</span> : null}
            </Pill>
          ))}
        </div>
      </Group>
      <Group title="Institution type">
        {COLLEGE_TYPES.map((t) => (
          <Check key={t} label={COLLEGE_TYPE_LABELS[t]} count={meta?.facets.type[t]} checked={values("type").includes(t)} onChange={() => toggle("type", t)} />
        ))}
      </Group>
      <Group title="Ranking">
        <Check label="Ranked in NIRF only" checked={!!sp.get("ranked")} onChange={() => setOne("ranked", sp.get("ranked") ? null : "1")} />
      </Group>
    </div>
  );

  return (
    <div className="container-page py-8">
      <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="eyebrow">Discover</p>
          <h1 className="text-4xl">Colleges</h1>
        </div>
        <div className="w-full md:max-w-lg">
          <SearchBox key={sp.get("q") ?? ""} initial={sp.get("q") ?? ""} size="md" />
        </div>
      </div>

      <div className="grid gap-10 lg:grid-cols-[250px_1fr]">
        <aside className="hidden lg:block" aria-label="Filters">
          {filters}
        </aside>

        <section aria-live="polite" aria-busy={!hits}>
          <div className="flex flex-wrap items-center gap-2 border-b border-ink pb-3">
            <p className="mr-auto text-sm">
              {meta ? (
                <>
                  <span className="num font-semibold">{meta.total}</span> {meta.total === 1 ? "institution" : "institutions"}
                  {sp.get("q") ? <> for &ldquo;{sp.get("q")}&rdquo;</> : null}
                </>
              ) : (
                <span className="text-ink-3">Searching…</span>
              )}
            </p>
            <Button variant="secondary" size="sm" className="lg:hidden" onClick={() => setDrawer(true)}>
              <SlidersHorizontal size={14} /> Filters{active.length ? ` (${active.length})` : ""}
            </Button>
            <label className="flex items-center gap-2 text-sm text-ink-3">
              Sort
              <select className="input !w-auto !py-1" value={meta?.sort ?? sp.get("sort") ?? ""} onChange={(e) => setOne("sort", e.target.value)}>
                {SORTS.filter(([v]) => v !== "relevance" || sp.get("q")).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {active.length ? (
            <div className="flex flex-wrap items-center gap-1.5 py-3">
              {active.map((c) => (
                <button
                  key={c.k + c.v}
                  onClick={() => (MULTI as readonly string[]).includes(c.k) ? toggle(c.k, c.v) : setOne(c.k, null)}
                  className="inline-flex items-center gap-1 rounded-full border border-ink/70 px-2.5 py-0.5 text-xs hover:bg-paper-2"
                  aria-label={`Remove filter ${c.label}`}
                >
                  {c.label} <X size={12} />
                </button>
              ))}
              <button className="ml-1 text-xs link" onClick={() => router.push(sp.get("q") ? `/discover?q=${encodeURIComponent(sp.get("q")!)}` : "/discover")}>
                Clear all
              </button>
            </div>
          ) : null}
          {(meta?.sort === "ranking" || sp.get("sort") === "ranking") && !values("stream").length ? (
            <Notice className="mt-3">NIRF ranks are grouped by category (Engineering, Management…). A rank in one category is not comparable with a rank in another. Unranked institutions are listed last: no rank means not ranked, not &ldquo;low&rdquo;.</Notice>
          ) : null}

          {error ? (
            <Notice tone="bad" className="mt-4">
              {error}
            </Notice>
          ) : !hits ? (
            <div className="space-y-4 pt-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-24" />
              ))}
            </div>
          ) : hits.length === 0 ? (
            <div className="pt-6">
              <Empty title="No institutions match these filters">
                Try removing a filter or raising the budget. Institutions without published fee data are excluded when a budget is set.
              </Empty>
            </div>
          ) : (
            <>
              <div>
                {hits.map((h) => (
                  <CollegeResult key={h.id} hit={h} />
                ))}
              </div>
              {meta && meta.totalPages > 1 ? (
                <nav className="mt-6 flex items-center justify-between text-sm" aria-label="Pagination">
                  <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => goPage(page - 1)}>
                    Previous
                  </Button>
                  <span className="num text-ink-3">
                    Page {page} of {meta.totalPages}
                  </span>
                  <Button variant="secondary" size="sm" disabled={page >= meta.totalPages} onClick={() => goPage(page + 1)}>
                    Next
                  </Button>
                </nav>
              ) : null}
            </>
          )}
        </section>
      </div>

      {drawer ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Filters">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setDrawer(false)} />
          <div className="absolute inset-y-0 right-0 flex w-[88%] max-w-sm flex-col bg-paper shadow-lift animate-rise">
            <div className="flex items-center justify-between border-b border-line px-5 py-3">
              <p className="font-display text-lg">Filters</p>
              <button onClick={() => setDrawer(false)} aria-label="Close filters" className="rounded p-1.5 hover:bg-paper-2">
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 overflow-auto px-5 py-4">{filters}</div>
            <div className="border-t border-line p-4">
              <Button className="w-full" onClick={() => setDrawer(false)}>
                Show {meta?.total ?? ""} results
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );

  function goPage(n: number) {
    const p = new URLSearchParams(qs);
    p.set("page", String(n));
    router.push(`/discover?${p}`);
  }
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="eyebrow mb-2">{title}</legend>
      {children}
    </fieldset>
  );
}

function Check({ label, count, checked, onChange }: { label: string; count?: number; checked: boolean; onChange: () => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 rounded px-1 py-1 hover:bg-paper-2">
      <input type="checkbox" checked={checked} onChange={onChange} className="h-3.5 w-3.5 accent-pine-600" />
      <span className="flex-1">{label}</span>
      {count != null ? <span className="num text-xs text-ink-4">{count}</span> : null}
    </label>
  );
}

function Pill({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} className={cn("rounded-full border px-2.5 py-1 text-xs transition-colors", on ? "border-ink bg-ink text-paper" : "border-line bg-white/60 hover:border-ink-3")}>
      {children}
    </button>
  );
}
