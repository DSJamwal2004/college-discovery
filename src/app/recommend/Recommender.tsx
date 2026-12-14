"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { Button, Card, Field, Money, Notice, Chip, Empty, Skeleton } from "@/components/ui";
import { CompareToggle } from "@/components/site/CompareTray";
import { ShortlistButton } from "@/components/college/ShortlistButton";
import { api, ClientApiError } from "@/lib/api-client";
import { STREAMS, STREAM_LABELS, COLLEGE_TYPES, COLLEGE_TYPE_LABELS, type Stream } from "@/lib/taxonomy";
import { FACTOR_LABELS, DEFAULT_WEIGHTS, annualCost, type FactorKey, type Recommendation } from "@/server/domain/recommend";
import { OVERALL_COPY } from "@/server/domain/eligibility";
import { cn, inr } from "@/lib/format";

type Weights = Record<FactorKey, number>;
const ELIG_LABEL: Record<string, { text: string; tone: "good" | "warn" | "bad" | "plain" }> = {
  MEETS: { text: "Meets requirements", tone: "good" },
  UNCONFIRMED: { text: "Likely eligible (unverified rules)", tone: "warn" },
  NEEDS_INFO: { text: "Add details to check", tone: "plain" },
  MAY_NOT_MEET: { text: "May not meet (unverified)", tone: "warn" },
  NOT_MET: { text: "Does not meet", tone: "bad" },
  NO_DATA: { text: "No rules on file", tone: "plain" },
};

export function Recommender({ exams, specs, states }: { exams: { slug: string; shortName: string; scoreType: string | null }[]; specs: { key: string; label: string; stream: string }[]; states: string[] }) {
  const sp = useSearchParams();
  const { status } = useSession();
  const [streams, setStreams] = useState<Stream[]>([]);
  const [interests, setInterests] = useState<string[]>(sp.get("interest") ? [sp.get("interest")!] : []);
  const [prefStates, setPrefStates] = useState<string[]>([]);
  const [budget, setBudget] = useState<string>("");
  const [types, setTypes] = useState<string[]>([]);
  const [c12, setC12] = useState("");
  const [subjects, setSubjects] = useState("");
  const [grad, setGrad] = useState("");
  const [exam, setExam] = useState({ slug: "", percentile: "", rank: "" });
  const [weights, setWeights] = useState<Weights>({ ...DEFAULT_WEIGHTS });
  const [results, setResults] = useState<Recommendation[] | null>(null);
  const [considered, setConsidered] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);

  useEffect(() => {
    if (status !== "authenticated") return;
    api<any>("/api/me/profile") // eslint-disable-line @typescript-eslint/no-explicit-any
      .then(({ data }) => {
        if (!data) return;
        setStreams(data.streams ?? []);
        if (!sp.get("interest")) setInterests(data.interests ?? []);
        setPrefStates(data.preferredStates ?? []);
        setBudget(data.maxAnnualBudget ? String(data.maxAnnualBudget) : "");
        setC12(data.class12Percent?.toString() ?? "");
        setSubjects((data.class12Subjects ?? []).join(", "));
        setGrad(data.graduationPercent?.toString() ?? "");
        const e = data.examScores?.[0];
        if (e) setExam({ slug: e.exam, percentile: e.percentile?.toString() ?? "", rank: e.rank?.toString() ?? "" });
        if (data.weights) setWeights({ ...DEFAULT_WEIGHTS, ...data.weights });
        setProfileLoaded(true);
      })
      .catch(() => {});
  }, [status, sp]);

  const num = (s: string) => (s.trim() === "" || isNaN(Number(s)) ? null : Number(s));
  const toggle = <T,>(list: T[], v: T, set: (x: T[]) => void) => set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  async function run(e?: React.FormEvent) {
    e?.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { data, meta } = await api<Recommendation[]>("/api/recommendations", {
        method: "POST",
        json: {
          preferences: { streams, interests, states: prefStates, maxAnnualBudget: num(budget), collegeTypes: types, weights },
          academics: {
            class12Percent: num(c12),
            class12Subjects: subjects.split(/[,;]/).map((s) => s.trim()).filter(Boolean),
            graduationPercent: num(grad),
            exams: exam.slug ? [{ exam: exam.slug, percentile: num(exam.percentile), rank: num(exam.rank) }] : [],
          },
        },
      });
      setResults(data);
      setConsidered(Number(meta?.considered ?? 0));
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not compute matches.");
    } finally {
      setBusy(false);
    }
  }

  async function saveProfile() {
    try {
      await api("/api/me/profile", {
        method: "PUT",
        json: {
          streams,
          interests,
          preferredStates: prefStates,
          maxAnnualBudget: num(budget),
          class12Percent: num(c12),
          class12Subjects: subjects.split(/[,;]/).map((s) => s.trim()).filter(Boolean),
          graduationPercent: num(grad),
          examScores: exam.slug ? [{ exam: exam.slug, percentile: num(exam.percentile), rank: num(exam.rank) }] : [],
          weights,
        },
      });
      setError(null);
      setProfileLoaded(true);
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not save profile.");
    }
  }

  const visibleSpecs = specs.filter((s) => !streams.length || streams.includes(s.stream as Stream));

  return (
    <div className="container-page py-10">
      <p className="eyebrow">Personal matches</p>
      <h1 className="text-4xl">Colleges that fit you, with the reasons</h1>
      <p className="mt-2 max-w-2xl text-ink-3">
        Scores are a weighted mean of the factors below. Missing data is left out, not counted against a college, and every result shows how much of its score rests on known data. This is not a prediction of admission.
      </p>

      <div className="mt-8 grid gap-10 lg:grid-cols-[340px_1fr]">
        <form onSubmit={run} className="space-y-6 lg:sticky lg:top-20 lg:self-start">
          <Fieldset title="What">
            <div className="flex flex-wrap gap-1.5">
              {STREAMS.filter((s) => specs.some((x) => x.stream === s)).map((s) => (
                <Toggle key={s} on={streams.includes(s)} onClick={() => toggle(streams, s, setStreams)}>{STREAM_LABELS[s]}</Toggle>
              ))}
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {visibleSpecs.map((s) => (
                <Toggle key={s.key} on={interests.includes(s.key)} onClick={() => toggle(interests, s.key, setInterests)} small>{s.label}</Toggle>
              ))}
            </div>
          </Fieldset>
          <Fieldset title="Where">
            <select className="input" value="" onChange={(e) => e.target.value && !prefStates.includes(e.target.value) && setPrefStates([...prefStates, e.target.value])} aria-label="Add a preferred state">
              <option value="">Add a state…</option>
              {states.map((s) => <option key={s}>{s}</option>)}
            </select>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {prefStates.map((s) => <Toggle key={s} on onClick={() => toggle(prefStates, s, setPrefStates)} small>{s} ×</Toggle>)}
            </div>
          </Fieldset>
          <Fieldset title="Budget & type">
            <Field label="Maximum annual tuition (₹)" hint={budget ? `${inr(Number(budget))} per year` : "Leave empty for no limit"} htmlFor="r-budget">
              <input id="r-budget" className="input" inputMode="numeric" value={budget} onChange={(e) => setBudget(e.target.value.replace(/[^0-9]/g, ""))} placeholder="e.g. 300000" />
            </Field>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {COLLEGE_TYPES.map((t) => <Toggle key={t} on={types.includes(t)} onClick={() => toggle(types, t, setTypes)} small>{COLLEGE_TYPE_LABELS[t]}</Toggle>)}
            </div>
          </Fieldset>
          <Fieldset title="Your academics (optional)">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Class 12 %" htmlFor="r-c12"><input id="r-c12" className="input" inputMode="decimal" value={c12} onChange={(e) => setC12(e.target.value)} /></Field>
              <Field label="Graduation %" htmlFor="r-grad"><input id="r-grad" className="input" inputMode="decimal" value={grad} onChange={(e) => setGrad(e.target.value)} /></Field>
            </div>
            <Field label="Class 12 subjects" htmlFor="r-sub"><input id="r-sub" className="input" value={subjects} onChange={(e) => setSubjects(e.target.value)} placeholder="Physics, Chemistry, Mathematics" /></Field>
            <div className="grid grid-cols-[1.3fr_1fr_1fr] gap-2">
              <Field label="Exam" htmlFor="r-exam">
                <select id="r-exam" className="input" value={exam.slug} onChange={(e) => setExam({ ...exam, slug: e.target.value })}>
                  <option value="">None</option>
                  {exams.map((x) => <option key={x.slug} value={x.slug}>{x.shortName}</option>)}
                </select>
              </Field>
              <Field label="Percentile" htmlFor="r-pct"><input id="r-pct" className="input" inputMode="decimal" disabled={!exam.slug} value={exam.percentile} onChange={(e) => setExam({ ...exam, percentile: e.target.value })} /></Field>
              <Field label="Rank" htmlFor="r-rank"><input id="r-rank" className="input" inputMode="numeric" disabled={!exam.slug} value={exam.rank} onChange={(e) => setExam({ ...exam, rank: e.target.value })} /></Field>
            </div>
          </Fieldset>
          <details className="rounded-md border border-line bg-white/40 p-3">
            <summary className="cursor-pointer text-sm font-medium">What matters most to you?</summary>
            <div className="mt-3 space-y-3">
              {(Object.keys(FACTOR_LABELS) as FactorKey[]).map((k) => (
                <label key={k} className="grid grid-cols-[1fr_auto] items-center gap-x-3 text-sm">
                  <span>{FACTOR_LABELS[k]}</span>
                  <span className="num text-xs text-ink-3">{weights[k] === 0 ? "ignore" : weights[k]}</span>
                  <input type="range" min={0} max={5} step={1} value={weights[k]} onChange={(e) => setWeights({ ...weights, [k]: Number(e.target.value) })} className="col-span-2 accent-pine-600" aria-label={`${FACTOR_LABELS[k]} weight`} />
                </label>
              ))}
            </div>
          </details>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={busy}>{busy ? "Scoring…" : "Find matches"}</Button>
            {status === "authenticated" ? <Button type="button" variant="ghost" onClick={saveProfile}>Save as my profile</Button> : null}
          </div>
          {profileLoaded ? <p className="text-xs text-ink-4">Using your saved profile.</p> : status === "unauthenticated" ? <p className="text-xs text-ink-4">Nothing is stored unless you sign in and save a profile.</p> : null}
        </form>

        <section aria-live="polite">
          {error ? <Notice tone="bad">{error}</Notice> : null}
          {busy && !results ? <div className="space-y-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-44" />)}</div> : null}
          {results === null && !busy ? (
            <Empty title="Set your preferences, then find matches">Start with a stream or course. Academic details unlock eligibility checks against the requirements on file.</Empty>
          ) : null}
          {results && results.length === 0 ? (
            <Empty title="No institutions match these hard filters">Courses, streams and states are filters; try widening them. Budget and type only affect the score.</Empty>
          ) : null}
          {results && results.length ? (
            <>
              <p className="mb-4 text-sm text-ink-3"><span className="num">{results.length}</span> of {considered} institutions considered.</p>
              <ol className="space-y-4">
                {results.map((r, i) => <ResultCard key={r.college.id} r={r} index={i + 1} />)}
              </ol>
            </>
          ) : null}
        </section>
      </div>
    </div>
  );
}

function ResultCard({ r, index }: { r: Recommendation; index: number }) {
  const top = r.programs[0];
  const cost = top ? annualCost(top) : null;
  const elig = top?.eligibility?.overall;
  return (
    <li>
      <Card className="p-5">
        <div className="flex flex-wrap items-start gap-4">
          <span className="num w-6 pt-1 text-sm text-ink-4">{index}</span>
          <div className="min-w-0 flex-1">
            <Link href={`/colleges/${r.college.slug}`} className="font-display text-xl leading-snug hover:text-pine-700">{r.college.name}</Link>
            <p className="text-sm text-ink-3">{r.college.city}, {r.college.state}{top ? <> · {top.degree} {top.name.replace(top.degree, "").trim()}</> : null}</p>
          </div>
          <div className="text-right">
            <p className="num text-3xl leading-none">{r.score}</p>
            <p className="text-[11px] text-ink-4" title="Share of the total weight that rests on known data">{Math.round(r.coverage * 100)}% of weight known</p>
          </div>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_1fr]">
          <div className="space-y-1.5">
            {r.factors.filter((f) => f.weight > 0).map((f) => (
              <div key={f.key} className="grid grid-cols-[7.5rem_1fr] items-center gap-2 text-xs" title={f.note}>
                <span className="text-ink-3">{f.label}</span>
                {f.score == null ? (
                  <span className="text-ink-4 italic">unknown</span>
                ) : (
                  <span className="h-1.5 rounded-full bg-paper-3/70"><span className={cn("block h-1.5 rounded-full", f.score >= 0.75 ? "bg-pine-600" : f.score >= 0.4 ? "bg-ochre-500" : "bg-brick-500")} style={{ width: `${Math.max(4, f.score * 100)}%` }} /></span>
                )}
              </div>
            ))}
          </div>
          <div className="space-y-2 text-sm">
            <p className="flex items-baseline justify-between gap-2"><span className="text-ink-3">Annual tuition</span><Money value={cost?.value} estimated={cost?.estimated} /></p>
            {elig ? <p className="flex items-baseline justify-between gap-2"><span className="text-ink-3">Eligibility</span><Chip tone={ELIG_LABEL[elig].tone === "plain" ? "plain" : ELIG_LABEL[elig].tone} className="!text-[11px]"><span title={OVERALL_COPY[elig]}>{ELIG_LABEL[elig].text}</span></Chip></p> : null}
          </div>
        </div>
        <ul className="mt-4 space-y-1 text-sm">
          {r.reasons.map((x) => <li key={x} className="flex gap-2"><span className="text-pine-600">+</span>{x}</li>)}
          {r.tradeoffs.map((x) => <li key={x} className="flex gap-2"><span className="text-brick-600">−</span>{x}</li>)}
          {r.unknowns.map((x) => <li key={x} className="flex gap-2 text-ink-3"><span>?</span>{x}</li>)}
        </ul>
        {r.verify.length ? <p className="mt-2 text-xs text-ochre-700">Verify: {r.verify.join(" · ")}</p> : null}
        <div className="mt-4 flex gap-2">
          <ShortlistButton collegeId={r.college.id} />
          <CompareToggle item={{ id: r.college.id, slug: r.college.slug, name: r.college.shortName ?? r.college.name }} />
        </div>
      </Card>
    </li>
  );
}

function Fieldset({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-2">
      <legend className="eyebrow mb-2">{title}</legend>
      {children}
    </fieldset>
  );
}

function Toggle({ on, onClick, children, small }: { on: boolean; onClick: () => void; children: React.ReactNode; small?: boolean }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} className={cn("rounded-full border transition-colors", small ? "px-2.5 py-0.5 text-xs" : "px-3 py-1 text-sm", on ? "border-ink bg-ink text-paper" : "border-line bg-white/60 hover:border-ink-3")}>
      {children}
    </button>
  );
}
