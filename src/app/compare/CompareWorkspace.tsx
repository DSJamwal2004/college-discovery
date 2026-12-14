"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { X, Plus } from "lucide-react";
import { useCompare, COMPARE_MAX } from "@/components/site/Providers";
import { Button, Empty, Money, Notice, Skeleton, StatusBadge, NirfMark, Unknown } from "@/components/ui";
import { api, ClientApiError } from "@/lib/api-client";
import { COLLEGE_TYPE_LABELS, LEVEL_LABELS, STREAMS, STREAM_LABELS, type CollegeTypeValue, type Level, type Stream } from "@/lib/taxonomy";
import { cn, inr } from "@/lib/format";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Profile = any;

function annual(p: { annualFee: number | null; totalFee: number | null; durationYears: number }) {
  if (p.annualFee != null) return { value: p.annualFee, estimated: false };
  if (p.totalFee != null && p.durationYears) return { value: Math.round(p.totalFee / p.durationYears), estimated: true };
  return null;
}

export function CompareWorkspace() {
  const sp = useSearchParams();
  const router = useRouter();
  const tray = useCompare();
  const { status } = useSession();
  const urlIds = useMemo(() => (sp.get("ids") ?? "").split(",").filter(Boolean).slice(0, COMPARE_MAX), [sp]);
  const ids = urlIds.length ? urlIds : tray.items.map((i) => i.id);
  const key = ids.join(",");
  const [rows, setRows] = useState<Profile[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [stream, setStream] = useState<Stream | "ALL">("ALL");
  const [saved, setSaved] = useState<string | null>(null);

  useEffect(() => {
    if (!key) {
      setRows([]);
      return;
    }
    setRows(null);
    api<Profile[]>(`/api/compare?ids=${encodeURIComponent(key)}`)
      .then(({ data }) => {
        setRows(data);
        // keep the tray in step with what is being compared
        for (const c of data) if (!tray.has(c.id) && !tray.full) tray.toggle({ id: c.id, slug: c.slug, name: c.shortName ?? c.name });
      })
      .catch((e) => setError(e instanceof ClientApiError ? e.message : "Could not load the comparison."));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  function removeCollege(id: string) {
    tray.remove(id);
    const next = ids.filter((x) => x !== id);
    router.replace(next.length ? `/compare?ids=${next.join(",")}` : "/compare");
  }

  async function save() {
    try {
      await api("/api/me/comparisons", { method: "POST", json: { collegeIds: rows!.map((r) => r.id) } });
      setSaved("Saved to your dashboard.");
    } catch (e) {
      setSaved(e instanceof ClientApiError ? e.message : "Could not save.");
    }
  }

  const streams = useMemo(() => STREAMS.filter((s) => rows?.some((r) => r.programs.some((p: any) => p.stream === s))), [rows]);
  const progs = (c: Profile) => c.programs.filter((p: any) => stream === "ALL" || p.stream === stream);
  const minFee = (c: Profile) => {
    const vals = progs(c).map(annual).filter(Boolean) as { value: number; estimated: boolean }[];
    if (!vals.length) return null;
    return vals.reduce((a, b) => (b.value < a.value ? b : a));
  };
  const placement = (c: Profile) => c.placementStats[0] ?? null;

  if (error) return <div className="container-page py-10"><Notice tone="bad">{error}</Notice></div>;

  return (
    <div className="container-page py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Compare</p>
          <h1 className="text-4xl">Side by side</h1>
          <p className="mt-1 text-sm text-ink-3">Up to {COMPARE_MAX} institutions. Values carry their verification status; blanks mean the data is not on file.</p>
        </div>
        {rows && rows.length >= 2 ? (
          <div className="flex items-center gap-3">
            {saved ? <span className="text-sm text-ink-3">{saved}</span> : null}
            {status === "authenticated" ? (
              <Button variant="secondary" size="sm" onClick={save} disabled={!!saved}>Save comparison</Button>
            ) : (
              <Link href={`/login?next=${encodeURIComponent(`/compare?ids=${key}`)}`} className="text-sm link">Sign in to save</Link>
            )}
          </div>
        ) : null}
      </div>

      {rows === null ? (
        <Skeleton className="mt-8 h-96" />
      ) : rows.length === 0 ? (
        <div className="mt-8">
          <Empty title="Nothing to compare yet" action={<Link href="/discover" className="link">Browse colleges</Link>}>
            Use the &ldquo;Compare&rdquo; button on any college to add it here.
          </Empty>
        </div>
      ) : (
        <>
          {streams.length > 1 ? (
            <div className="mt-6 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-ink-3">Programmes in:</span>
              {(["ALL", ...streams] as const).map((s) => (
                <button key={s} onClick={() => setStream(s)} aria-pressed={stream === s} className={cn("rounded-full border px-3 py-1 text-xs", stream === s ? "border-ink bg-ink text-paper" : "border-line hover:border-ink-3")}>
                  {s === "ALL" ? "All streams" : STREAM_LABELS[s]}
                </button>
              ))}
            </div>
          ) : null}

          <div className="mt-6 overflow-x-auto">
            <table className="w-full min-w-[720px] table-fixed border-collapse text-sm">
              <colgroup>
                <col className="w-44" />
                {rows.map((r) => <col key={r.id} />)}
                {rows.length < COMPARE_MAX ? <col className="w-40" /> : null}
              </colgroup>
              <thead>
                <tr className="border-b border-ink align-top">
                  <th />
                  {rows.map((c) => (
                    <th key={c.id} className="px-3 pb-4 text-left font-normal">
                      <div className="flex items-start justify-between gap-2">
                        <Link href={`/colleges/${c.slug}`} className="font-display text-lg leading-snug hover:text-pine-700">{c.name}</Link>
                        <button onClick={() => removeCollege(c.id)} className="rounded p-1 text-ink-3 hover:bg-paper-2" aria-label={`Remove ${c.name}`}><X size={15} /></button>
                      </div>
                      <p className="text-xs text-ink-3">{c.city}, {c.state}</p>
                    </th>
                  ))}
                  {rows.length < COMPARE_MAX ? (
                    <th className="px-3 pb-4 align-middle">
                      <Link href="/discover" className="flex h-16 items-center justify-center gap-1 rounded-md border border-dashed border-line text-xs text-ink-3 hover:border-ink-3"><Plus size={14} /> Add college</Link>
                    </th>
                  ) : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                <Row label="Type">{rows.map((c) => <Cell key={c.id}>{COLLEGE_TYPE_LABELS[c.type as CollegeTypeValue]}{c.established ? <span className="text-ink-3"> · est. {c.established}</span> : null}</Cell>)}</Row>
                <Row label="NIRF (latest)" hint="Each rank is within its own category">
                  {rows.map((c) => {
                    const ranks = c.rankings.filter((r: any) => r.status === "VERIFIED" && r.rank);
                    const y = Math.max(0, ...ranks.map((r: any) => r.year));
                    const cur = ranks.filter((r: any) => r.year === y);
                    return <Cell key={c.id}>{cur.length ? <div className="flex flex-wrap gap-1">{cur.map((r: any) => <NirfMark key={r.id} rank={r.rank} category={r.category} year={r.year} />)}</div> : <Unknown>Not ranked in lists on file</Unknown>}</Cell>;
                  })}
                </Row>
                <Row label="NAAC grade">
                  {rows.map((c) => {
                    const a = c.accreditations.find((x: any) => x.body === "NAAC");
                    return <Cell key={c.id}>{a?.grade ? <span className="flex items-center gap-2">{a.grade} <StatusBadge status={a.status} verifiedAt={a.verifiedAt} compact /></span> : <Unknown />}</Cell>;
                  })}
                </Row>
                <Row label="Lowest annual tuition">
                  {rows.map((c) => {
                    const f = minFee(c);
                    return <Cell key={c.id}><Money value={f?.value} estimated={f?.estimated} className="text-base" /></Cell>;
                  })}
                </Row>
                <BarRow label="Fee scale" values={rows.map((c) => minFee(c)?.value ?? null)} />
                <Row label="Programmes">
                  {rows.map((c) => {
                    const ps = progs(c);
                    const byLevel = Object.entries(ps.reduce((a: Record<string, string[]>, p: any) => ((a[p.level] ??= []).push(p.degree), a), {}));
                    return <Cell key={c.id}>{ps.length ? <ul className="space-y-1">{byLevel.map(([l, d]) => <li key={l}><span className="text-ink-3">{LEVEL_LABELS[l as Level]}:</span> {[...new Set(d as string[])].join(", ")}</li>)}</ul> : <Unknown>None in this stream</Unknown>}</Cell>;
                  })}
                </Row>
                <Row label="Entrance exams">
                  {rows.map((c) => {
                    const ex = [...new Set(progs(c).flatMap((p: any) => p.exams.map((e: any) => e.exam.shortName)))];
                    return <Cell key={c.id}>{ex.length ? ex.join(", ") : <Unknown>Not on file</Unknown>}</Cell>;
                  })}
                </Row>
                <Row label="Average package" hint="Latest year on file; scope varies">
                  {rows.map((c) => {
                    const p = placement(c);
                    return <Cell key={c.id}>{p?.avgPackage ? <span className="flex flex-wrap items-center gap-2"><Money value={p.avgPackage} className="text-base" /> <span className="text-xs text-ink-4">{p.year}</span> <StatusBadge status={p.status} verifiedAt={p.verifiedAt} compact /></span> : <Unknown />}</Cell>;
                  })}
                </Row>
                <BarRow label="Package scale" values={rows.map((c) => placement(c)?.avgPackage ?? null)} tone="pine" />
                <Row label="Placement rate">
                  {rows.map((c) => {
                    const p = placement(c);
                    return <Cell key={c.id}>{p?.placementRate != null ? <span className="num">{p.placementRate}%</span> : <Unknown />}</Cell>;
                  })}
                </Row>
                <Row label="Facilities">
                  {rows.map((c) => <Cell key={c.id}>{c.facilities.length ? <span className="text-ink-2">{c.facilities.map((f: any) => f.name).join(", ")}</span> : <Unknown />}</Cell>)}
                </Row>
                <Row label="Website">
                  {rows.map((c) => <Cell key={c.id}>{c.website ? <a className="link break-all" href={c.website} target="_blank" rel="noopener noreferrer">{c.website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}</a> : <Unknown />}</Cell>)}
                </Row>
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-xs text-ink-4">Fees in INR ({inr(100000)} = one lakh). ≈ marks annual figures estimated from the total programme fee.</p>
        </>
      )}
    </div>
  );

  function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
    return (
      <tr className="align-top">
        <th scope="row" className="py-3 pr-3 text-left font-normal">
          <span className="text-[13px] font-medium">{label}</span>
          {hint ? <span className="block text-[11px] text-ink-4">{hint}</span> : null}
        </th>
        {children}
        {rows && rows.length < COMPARE_MAX ? <td /> : null}
      </tr>
    );
  }
}

function Cell({ children }: { children: React.ReactNode }) {
  return <td className="px-3 py-3">{children}</td>;
}

function BarRow({ label, values, tone = "ink" }: { label: string; values: (number | null)[]; tone?: "ink" | "pine" }) {
  const max = Math.max(1, ...values.map((v) => v ?? 0));
  if (values.every((v) => v == null)) return null;
  return (
    <tr aria-hidden>
      <th scope="row" className="py-2 pr-3 text-left text-[11px] font-normal text-ink-4">{label}</th>
      {values.map((v, i) => (
        <td key={i} className="px-3 py-2">
          {v != null ? (
            <div className="h-2 w-full rounded-full bg-paper-3/60">
              <div className={cn("h-2 rounded-full", tone === "pine" ? "bg-pine-600" : "bg-ink")} style={{ width: `${Math.max(4, (v / max) * 100)}%` }} />
            </div>
          ) : (
            <span className="text-[11px] text-ink-4">no data</span>
          )}
        </td>
      ))}
      {values.length < COMPARE_MAX ? <td /> : null}
    </tr>
  );
}
