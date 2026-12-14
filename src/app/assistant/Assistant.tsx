"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowUp, RotateCcw } from "lucide-react";
import { Money, Notice, StatusBadge, NirfMark, Chip } from "@/components/ui";
import { CompareToggle } from "@/components/site/CompareTray";
import { api, ClientApiError } from "@/lib/api-client";
import { OVERALL_COPY } from "@/server/domain/eligibility";
import type { AssistantReply } from "@/server/ai/assistant";
import { cn } from "@/lib/format";

interface Turn {
  role: "user" | "assistant";
  text: string;
  reply?: AssistantReply;
}

const STARTERS = [
  "Computer science colleges in Tamil Nadu under 2 lakh a year",
  "MBA colleges that accept CAT",
  "Am I eligible for IIT Bombay with 82% in class 12 PCM?",
  "Compare IIT Delhi and BITS Pilani",
];
const KEY = "admitiq.assistant.conversation";

export function Assistant() {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);

  // Resume the last conversation in this browser (only the id is kept locally; content is server-side and owner-checked).
  useEffect(() => {
    const id = sessionStorage.getItem(KEY);
    if (!id) return;
    api<{ id: string; messages: { role: string; content: string; data: AssistantReply | null }[] }>(`/api/assistant/conversations/${id}`)
      .then(({ data }) => {
        setConversationId(data.id);
        setTurns(data.messages.map((m) => ({ role: m.role === "user" ? "user" : "assistant", text: m.content, reply: m.data ?? undefined })));
      })
      .catch(() => sessionStorage.removeItem(KEY));
  }, []);

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns, busy]);

  async function send(text: string) {
    const message = text.trim();
    if (!message || busy) return;
    setInput("");
    setError(null);
    setTurns((t) => [...t, { role: "user", text: message }]);
    setBusy(true);
    try {
      const { data } = await api<{ conversationId: string; reply: AssistantReply }>("/api/assistant/chat", { method: "POST", json: { message, conversationId: conversationId ?? undefined } });
      setConversationId(data.conversationId);
      sessionStorage.setItem(KEY, data.conversationId);
      setTurns((t) => [...t, { role: "assistant", text: data.reply.text, reply: data.reply }]);
    } catch (e) {
      setError(e instanceof ClientApiError ? e.message : "The assistant is unavailable right now.");
      setTurns((t) => t.slice(0, -1));
      setInput(message);
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    sessionStorage.removeItem(KEY);
    setConversationId(null);
    setTurns([]);
  }

  return (
    <div className="container-page flex min-h-[calc(100vh-3.5rem)] max-w-3xl flex-col py-8">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Ask AdmitIQ</p>
          <h1 className="text-4xl">Questions, answered from the records</h1>
        </div>
        {turns.length ? (
          <button onClick={reset} className="flex items-center gap-1 text-sm text-ink-3 hover:text-ink"><RotateCcw size={14} /> New</button>
        ) : null}
      </div>
      <p className="mt-2 text-sm text-ink-3">Answers come only from AdmitIQ&apos;s database and say how sure they are. It will tell you when something is not on file. It does not predict admission chances.</p>

      <div className="mt-8 flex-1 space-y-6" aria-live="polite">
        {turns.length === 0 ? (
          <div className="grid gap-2 sm:grid-cols-2">
            {STARTERS.map((s) => (
              <button key={s} onClick={() => send(s)} className="rounded-lg border border-line bg-white/50 p-4 text-left text-sm hover:border-ink-3">{s}</button>
            ))}
          </div>
        ) : null}
        {turns.map((t, i) => (t.role === "user" ? (
          <div key={i} className="flex justify-end">
            <p className="max-w-[85%] rounded-2xl rounded-br-sm bg-ink px-4 py-2.5 text-paper">{t.text}</p>
          </div>
        ) : (
          <AssistantTurn key={i} turn={t} onAsk={send} last={i === turns.length - 1} />
        )))}
        {busy ? <p className="text-sm text-ink-3 animate-pulse">Looking it up…</p> : null}
        {error ? <Notice tone="bad">{error}</Notice> : null}
        <div ref={end} />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="sticky bottom-4 mt-6 flex items-end gap-2 rounded-xl border border-ink/80 bg-white p-2 shadow-lift">
        <label htmlFor="ask" className="sr-only">Your question</label>
        <textarea
          id="ask"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); } }}
          rows={1}
          maxLength={600}
          placeholder="e.g. cheaper options in Karnataka?"
          className="max-h-40 min-h-[40px] flex-1 resize-none bg-transparent px-2 py-2 text-[15px] outline-none placeholder:text-ink-4"
        />
        <button type="submit" disabled={busy || !input.trim()} className="flex h-10 w-10 items-center justify-center rounded-lg bg-ink text-paper disabled:opacity-40" aria-label="Send">
          <ArrowUp size={18} />
        </button>
      </form>
    </div>
  );
}

function AssistantTurn({ turn, onAsk, last }: { turn: Turn; onAsk: (s: string) => void; last: boolean }) {
  const r = turn.reply;
  return (
    <div className="space-y-3">
      <div className="whitespace-pre-line leading-relaxed">{turn.text}</div>
      {r?.understood?.length ? (
        <p className="flex flex-wrap items-center gap-1.5 text-xs text-ink-3">Understood as: {r.understood.map((u) => <Chip key={u}>{u}</Chip>)}</p>
      ) : null}
      {r?.cards?.length ? (
        <ul className="grid gap-3">
          {r.cards.map((c) => (
            <li key={c.id} className="rounded-lg border border-line bg-white/55 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link href={`/colleges/${c.slug}`} className="font-display text-lg hover:text-pine-700">{c.name}</Link>
                  <p className="text-xs text-ink-3">{c.city}, {c.state}</p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  {c.nirf?.rank ? <NirfMark rank={c.nirf.rank} category={c.nirf.category} year={c.nirf.year} /> : null}
                  <span className="num text-xs text-ink-3" title="Match score; coverage shows how much rests on known data">{c.score} · {Math.round(c.coverage * 100)}% known</span>
                </div>
              </div>
              {c.programs.length ? (
                <ul className="mt-2 space-y-1 text-sm">
                  {c.programs.map((p) => (
                    <li key={p.name + p.degree} className="flex flex-wrap items-baseline justify-between gap-2">
                      <span>{p.degree} · {p.name.replace(p.degree, "").trim()}</span>
                      <span className="flex items-center gap-2"><Money value={p.annual} estimated={p.estimated} suffix="/yr" />{p.annual != null ? <StatusBadge status={p.feeStatus} compact /> : null}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
              {c.reasons.length ? <p className="mt-2 text-xs text-ink-2">{c.reasons.slice(0, 3).join(" · ")}</p> : null}
              {c.unknowns.length ? <p className="mt-1 text-xs text-ink-4">Unknown: {c.unknowns.slice(0, 2).join(" · ")}</p> : null}
              <div className="mt-3"><CompareToggle item={{ id: c.id, slug: c.slug, name: c.shortName ?? c.name }} /></div>
            </li>
          ))}
        </ul>
      ) : null}
      {r?.compare ? (
        <div className="overflow-x-auto rounded-lg border border-line bg-white/55">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-line text-left"><th className="p-3" />{r.compare.names.map((n) => <th key={n} className="p-3 font-display font-normal">{n}</th>)}</tr></thead>
            <tbody className="divide-y divide-line">
              {r.compare.rows.map((row) => <tr key={row.label}><th scope="row" className="p-3 text-left text-xs font-medium text-ink-3">{row.label}</th>{row.values.map((v, j) => <td key={j} className="p-3">{v}</td>)}</tr>)}
            </tbody>
          </table>
          <div className="border-t border-line p-3 text-sm"><Link className="link" href={`/compare?ids=${r.compare.ids.join(",")}`}>Open full comparison</Link></div>
        </div>
      ) : null}
      {r?.eligibility?.length ? (
        <ul className="space-y-3">
          {r.eligibility.map((e, i) => (
            <li key={i} className="rounded-lg border border-line bg-white/55 p-4 text-sm">
              <p className="font-medium">{e.college.name} · {e.program.degree} {e.program.name.replace(e.program.degree, "").trim()}</p>
              <p className="mt-1 text-ink-2">{OVERALL_COPY[e.result.overall]}</p>
              <ul className="mt-2 space-y-1">
                {e.result.checks.map((c, k) => (
                  <li key={`${c.ruleId}-${k}`} className={cn("flex gap-2", c.outcome === "NOT_SATISFIED" ? "text-brick-700" : c.outcome === "SATISFIED" ? "text-pine-700" : "text-ink-3")}>
                    <span className="num w-3">{c.outcome === "SATISFIED" ? "✓" : c.outcome === "NOT_SATISFIED" ? "✕" : c.outcome === "AWAITING_VERIFICATION" ? "~" : "?"}</span>
                    <span>{c.requirement} — {c.detail}{c.verified ? "" : " (unverified)"}</span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      ) : null}
      {r?.exams?.length ? (
        <ul className="grid gap-2 sm:grid-cols-2">
          {r.exams.map((e) => (
            <li key={e.slug} className="rounded-lg border border-line bg-white/55 p-3 text-sm">
              <Link href={`/exams/${e.slug}`} className="font-medium hover:text-pine-700">{e.shortName}</Link> <StatusBadge status={e.status} compact />
              <p className="text-xs text-ink-3">{e.name}</p>
              {e.colleges.length ? <p className="mt-1 text-xs text-ink-2">Used by: {e.colleges.slice(0, 4).join(", ")}{e.colleges.length > 4 ? "…" : ""}</p> : null}
            </li>
          ))}
        </ul>
      ) : null}
      {last && r?.relaxations?.length ? (
        <div className="flex flex-wrap gap-2">
          {r.relaxations.map((x) => <button key={x.prompt} onClick={() => onAsk(x.prompt)} className="rounded-full border border-pine-500/40 bg-pine-50 px-3 py-1 text-xs text-pine-800 hover:border-pine-600">{x.label} ({x.count})</button>)}
        </div>
      ) : null}
      {last && r?.suggestions?.length ? (
        <div className="flex flex-wrap gap-2">
          {r.suggestions.map((s) => <button key={s} onClick={() => onAsk(s)} className="rounded-full border border-line px-3 py-1 text-xs hover:border-ink-3">{s}</button>)}
        </div>
      ) : null}
      {r ? <p className="text-[11px] text-ink-4">{r.mode === "ai" ? "Phrased by an AI model from database facts" : "Answered directly from the database"}</p> : null}
    </div>
  );
}
