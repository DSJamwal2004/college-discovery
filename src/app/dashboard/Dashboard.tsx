"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Button, Card, Empty, Field, Notice, NirfMark, ButtonLink } from "@/components/ui";
import { api, ClientApiError } from "@/lib/api-client";
import { STREAM_LABELS, specializationLabel, type Stream } from "@/lib/taxonomy";
import { cn, formatDate, inr } from "@/lib/format";

const STATUSES = [
  ["CONSIDERING", "Considering"],
  ["SHORTLISTED", "Shortlisted"],
  ["APPLYING", "Applying"],
  ["APPLIED", "Applied"],
  ["DROPPED", "Dropped"],
] as const;
const TABS = ["Shortlist", "Comparisons", "History", "Profile", "Account"] as const;

export function Dashboard({ user, initial }: { user: { name: string | null; email: string }; initial: any }) {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Shortlist");
  const [shortlist, setShortlist] = useState<any[]>(initial.shortlist);
  const [comparisons, setComparisons] = useState<any[]>(initial.comparisons);
  const [history, setHistory] = useState<{ searches: any[]; views: any[]; conversations: any[] }>({ searches: initial.searches, views: initial.views, conversations: initial.conversations });
  const [msg, setMsg] = useState<string | null>(null);

  async function updateItem(collegeId: string, patch: { status?: string; note?: string | null }) {
    setShortlist((s) => s.map((x) => (x.collegeId === collegeId ? { ...x, ...patch } : x)));
    try {
      await api(`/api/me/shortlist/${collegeId}`, { method: "PATCH", json: patch });
    } catch (e) {
      setMsg(e instanceof ClientApiError ? e.message : "Could not save.");
    }
  }
  async function removeItem(collegeId: string) {
    await api(`/api/me/shortlist/${collegeId}`, { method: "DELETE" });
    setShortlist((s) => s.filter((x) => x.collegeId !== collegeId));
  }
  async function removeComparison(id: string) {
    await api(`/api/me/comparisons/${id}`, { method: "DELETE" });
    setComparisons((c) => c.filter((x) => x.id !== id));
  }
  async function clear(kind: "searches" | "views" | "conversations") {
    await api(`/api/me/history?kind=${kind}`, { method: "DELETE" });
    setHistory((h) => ({ ...h, [kind]: [] }));
  }

  const counts = Object.fromEntries(STATUSES.map(([k]) => [k, shortlist.filter((s) => s.status === k).length]));

  return (
    <div className="container-page py-10">
      <p className="eyebrow">Dashboard</p>
      <h1 className="text-4xl">{user.name ? `Hello, ${user.name.split(" ")[0]}` : "Your dashboard"}</h1>
      <div role="tablist" aria-label="Dashboard sections" className="mt-6 flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cn("whitespace-nowrap border-b-2 px-3 py-2 text-sm", tab === t ? "border-ink text-ink" : "border-transparent text-ink-3 hover:text-ink")}>
            {t}
            {t === "Shortlist" && shortlist.length ? <span className="num ml-1 text-xs text-ink-4">{shortlist.length}</span> : null}
          </button>
        ))}
      </div>
      {msg ? <Notice tone="bad" className="mt-4">{msg}</Notice> : null}

      <div className="mt-8" role="tabpanel">
        {tab === "Shortlist" ? (
          shortlist.length ? (
            <>
              <div className="mb-4 flex flex-wrap gap-2 text-xs text-ink-3">
                {STATUSES.map(([k, l]) => <span key={k} className="rounded-full border border-line px-2.5 py-0.5">{l} <span className="num">{counts[k]}</span></span>)}
              </div>
              <ul className="space-y-3">
                {shortlist.map((s) => {
                  const nirf = s.college.rankings?.[0];
                  return (
                    <li key={s.id}>
                      <Card className="grid gap-3 p-4 md:grid-cols-[1fr_180px_1.2fr_auto] md:items-start">
                        <div>
                          <Link href={`/colleges/${s.college.slug}`} className="font-display text-lg hover:text-pine-700">{s.college.name}</Link>
                          <p className="text-xs text-ink-3">{s.college.city}, {s.college.state}</p>
                          {nirf?.rank ? <div className="mt-1"><NirfMark rank={nirf.rank} category={nirf.category} year={nirf.year} /></div> : null}
                        </div>
                        <Field label="Status" htmlFor={`st-${s.id}`}>
                          <select id={`st-${s.id}`} className="input" value={s.status} onChange={(e) => updateItem(s.collegeId, { status: e.target.value })}>
                            {STATUSES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                          </select>
                        </Field>
                        <Field label="Note" htmlFor={`nt-${s.id}`}>
                          <textarea id={`nt-${s.id}`} rows={2} maxLength={1000} className="input" defaultValue={s.note ?? ""} onBlur={(e) => e.target.value !== (s.note ?? "") && updateItem(s.collegeId, { note: e.target.value || null })} placeholder="Deadlines, documents, questions…" />
                        </Field>
                        <button onClick={() => removeItem(s.collegeId)} className="self-start rounded p-2 text-ink-3 hover:bg-paper-2 hover:text-brick-600" aria-label={`Remove ${s.college.name}`}><Trash2 size={16} /></button>
                      </Card>
                    </li>
                  );
                })}
              </ul>
              {shortlist.length >= 2 ? (
                <div className="mt-4"><ButtonLink href={`/compare?ids=${shortlist.slice(0, 4).map((s) => s.collegeId).join(",")}`} variant="secondary" size="sm">Compare {Math.min(4, shortlist.length)} shortlisted</ButtonLink></div>
              ) : null}
            </>
          ) : (
            <Empty title="Your shortlist is empty" action={<ButtonLink href="/discover" size="sm">Discover colleges</ButtonLink>}>Use the bookmark button on any college to save it here and track your applications.</Empty>
          )
        ) : null}

        {tab === "Comparisons" ? (
          comparisons.length ? (
            <ul className="divide-y divide-line border-y border-line">
              {comparisons.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center gap-3 py-3">
                  <Link href={`/compare?ids=${c.items.map((i: any) => i.collegeId).join(",")}`} className="flex-1 font-medium hover:text-pine-700">{c.title}</Link>
                  <span className="text-xs text-ink-4">{formatDate(c.createdAt)}</span>
                  <button onClick={() => removeComparison(c.id)} className="rounded p-1.5 text-ink-3 hover:text-brick-600" aria-label="Delete comparison"><Trash2 size={15} /></button>
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="No saved comparisons">Open the comparison workspace and choose &ldquo;Save comparison&rdquo;.</Empty>
          )
        ) : null}

        {tab === "History" ? (
          <div className="grid gap-10 md:grid-cols-2">
            <HistoryList title="Recently viewed" onClear={() => clear("views")} empty="No colleges viewed yet.">
              {history.views.map((v) => <li key={v.id} className="flex justify-between gap-2 py-2 text-sm"><Link className="hover:text-pine-700" href={`/colleges/${v.college.slug}`}>{v.college.name}</Link><span className="text-xs text-ink-4">{formatDate(v.viewedAt)}</span></li>)}
            </HistoryList>
            <HistoryList title="Recent searches" onClear={() => clear("searches")} empty="No searches yet.">
              {history.searches.map((s) => {
                const p = new URLSearchParams();
                if (s.query) p.set("q", s.query);
                for (const [k, v] of Object.entries(s.filters ?? {})) if (v != null && !(Array.isArray(v) && !v.length)) p.set(k, Array.isArray(v) ? v.join(",") : String(v));
                const label = [s.query, ...Object.values(s.filters ?? {}).flat().filter(Boolean)].join(" · ") || "All colleges";
                return <li key={s.id} className="flex justify-between gap-2 py-2 text-sm"><Link className="truncate hover:text-pine-700" href={`/discover?${p}`}>{label}</Link><span className="num text-xs text-ink-4">{s.resultCount}</span></li>;
              })}
            </HistoryList>
            <HistoryList title="Assistant conversations" onClear={() => clear("conversations")} empty="No conversations yet.">
              {history.conversations.map((c) => <li key={c.id} className="flex justify-between gap-2 py-2 text-sm"><span className="truncate">{c.title ?? "Conversation"}</span><span className="text-xs text-ink-4">{formatDate(c.updatedAt)}</span></li>)}
            </HistoryList>
          </div>
        ) : null}

        {tab === "Profile" ? <ProfileSummary profile={initial.profile} /> : null}
        {tab === "Account" ? <Account email={user.email} /> : null}
      </div>
    </div>
  );
}

function HistoryList({ title, onClear, empty, children }: { title: string; onClear: () => void; empty: string; children: React.ReactNode[] }) {
  return (
    <section>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-xl">{title}</h2>
        {children.length ? <button onClick={onClear} className="text-xs link">Clear</button> : null}
      </div>
      {children.length ? <ul className="divide-y divide-line border-y border-line">{children}</ul> : <p className="text-sm text-ink-4">{empty}</p>}
    </section>
  );
}

function ProfileSummary({ profile }: { profile: any }) {
  if (!profile) return <Empty title="No profile yet" action={<ButtonLink href="/recommend" size="sm">Set up in the matcher</ButtonLink>}>Your preferences and marks power eligibility checks and matches. Set them in the matcher and choose &ldquo;Save as my profile&rdquo;.</Empty>;
  const rows: [string, string][] = [
    ["Streams", profile.streams.map((s: string) => STREAM_LABELS[s as Stream]).join(", ") || "—"],
    ["Courses", profile.interests.map((i: string) => specializationLabel(i) ?? i).join(", ") || "—"],
    ["States", profile.preferredStates.join(", ") || "Anywhere"],
    ["Budget", profile.maxAnnualBudget ? `${inr(profile.maxAnnualBudget)} per year` : "No limit"],
    ["Class 12", profile.class12Percent != null ? `${profile.class12Percent}%${profile.class12Subjects.length ? ` (${profile.class12Subjects.join(", ")})` : ""}` : "—"],
    ["Graduation", profile.graduationPercent != null ? `${profile.graduationPercent}%` : "—"],
    ["Exams", (profile.examScores ?? []).map((e: any) => `${e.exam.toUpperCase()}${e.percentile != null ? ` ${e.percentile} %ile` : ""}${e.rank != null ? ` rank ${e.rank}` : ""}`).join(", ") || "—"],
  ];
  return (
    <div className="max-w-xl">
      <dl className="divide-y divide-line border-y border-line text-sm">
        {rows.map(([k, v]) => <div key={k} className="grid grid-cols-[8rem_1fr] gap-3 py-2.5"><dt className="text-ink-3">{k}</dt><dd>{v}</dd></div>)}
      </dl>
      <div className="mt-4"><ButtonLink href="/recommend" size="sm" variant="secondary">Edit in the matcher</ButtonLink></div>
    </div>
  );
}

function Account({ email }: { email: string }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  async function del() {
    try {
      await api("/api/me", { method: "DELETE", json: { confirmEmail: confirm } });
      await signOut({ redirect: false });
      router.push("/");
      router.refresh();
    } catch (e) {
      setError(e instanceof ClientApiError ? e.message : "Could not delete the account.");
    }
  }
  return (
    <div className="max-w-xl space-y-10">
      <section>
        <h2 className="text-xl">Your data</h2>
        <p className="mt-1 text-sm text-ink-3">Download everything AdmitIQ stores about you: profile, shortlist, comparisons, history, conversations and reports.</p>
        <a href="/api/me/export" className="mt-3 inline-block text-sm link">Download my data (JSON)</a>
      </section>
      <section className="rounded-lg border border-brick-100 bg-brick-50/50 p-5">
        <h2 className="text-xl text-brick-700">Delete account</h2>
        <p className="mt-1 text-sm text-ink-2">This permanently deletes your account and all data listed above. It cannot be undone.</p>
        <Field label={`Type ${email} to confirm`} htmlFor="confirm-del">
          <input id="confirm-del" className="input" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" />
        </Field>
        {error ? <p className="mt-2 text-sm text-brick-600">{error}</p> : null}
        <Button variant="danger" size="sm" className="mt-3" disabled={confirm.trim().toLowerCase() !== email.toLowerCase()} onClick={del}>Delete my account</Button>
      </section>
    </div>
  );
}
