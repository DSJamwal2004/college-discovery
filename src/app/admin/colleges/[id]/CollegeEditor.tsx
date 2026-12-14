"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button, Field, Notice, StatusBadge } from "@/components/ui";
import { api, ClientApiError } from "@/lib/api-client";
import { COLLEGE_TYPES, COLLEGE_TYPE_LABELS, STREAMS, STREAM_LABELS } from "@/lib/taxonomy";
import { formatDate } from "@/lib/format";

const STATUSES = ["UNVERIFIED", "VERIFIED", "OUTDATED", "DISPUTED"];

function errText(e: unknown) {
  if (e instanceof ClientApiError) {
    const fe = (e.details as { fieldErrors?: Record<string, string[]> } | undefined)?.fieldErrors;
    return fe ? `${e.message} ${Object.entries(fe).map(([k, v]) => `${k}: ${v.join(", ")}`).join("; ")}` : e.message;
  }
  return "Request failed.";
}

const nul = (v: FormDataEntryValue | null) => (v == null || String(v).trim() === "" ? null : String(v).trim());
const int = (v: FormDataEntryValue | null) => (nul(v) == null ? null : Number(v));

export function CollegeEditor({ college, sources }: { college: any; sources: any[] }) {
  const router = useRouter();
  const [msg, setMsg] = useState<{ tone: "good" | "bad"; text: string } | null>(null);
  const officialSources = sources.filter((s) => s.kind !== "LEGACY_IMPORT");
  const msgRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (msg) msgRef.current?.scrollIntoView({ block: "center" });
  }, [msg]);

  async function saveCollege(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      await api(`/api/admin/colleges/${college.id}`, {
        method: "PATCH",
        json: {
          name: nul(f.get("name")) ?? undefined,
          shortName: nul(f.get("shortName")),
          city: nul(f.get("city")) ?? undefined,
          state: nul(f.get("state")) ?? undefined,
          type: f.get("type"),
          category: f.get("category"),
          established: int(f.get("established")),
          website: nul(f.get("website")),
          admissionsUrl: nul(f.get("admissionsUrl")),
          description: nul(f.get("description")),
          status: f.get("status"),
          sourceId: nul(f.get("sourceId")),
        },
      });
      setMsg({ tone: "good", text: "Institution saved." });
      router.refresh();
    } catch (err) {
      setMsg({ tone: "bad", text: errText(err) });
    }
  }

  async function saveProgram(id: string, f: FormData) {
    try {
      await api(`/api/admin/programs/${id}`, {
        method: "PATCH",
        json: {
          totalFee: int(f.get("totalFee")),
          annualFee: int(f.get("annualFee")),
          feeAcademicYear: nul(f.get("feeAcademicYear")),
          feeStatus: f.get("feeStatus"),
          feeSourceId: nul(f.get("feeSourceId")),
          totalSeats: int(f.get("totalSeats")),
        },
      });
      setMsg({ tone: "good", text: "Programme saved." });
      router.refresh();
    } catch (err) {
      setMsg({ tone: "bad", text: errText(err) });
    }
  }

  async function addProgram(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    try {
      await api(`/api/admin/colleges/${college.id}/programs`, {
        method: "POST",
        json: { name: nul(f.get("name")), degree: nul(f.get("degree")), durationYears: int(f.get("durationYears")), totalFee: int(f.get("totalFee")), annualFee: int(f.get("annualFee")), feeAcademicYear: nul(f.get("feeAcademicYear")) },
      });
      form.reset();
      setMsg({ tone: "good", text: "Programme added (unverified)." });
      router.refresh();
    } catch (err) {
      setMsg({ tone: "bad", text: errText(err) });
    }
  }

  async function deleteProgram(id: string, name: string) {
    if (!confirm(`Delete "${name}"? Its eligibility rules and exam links are deleted too.`)) return;
    try {
      await api(`/api/admin/programs/${id}`, { method: "DELETE" });
      router.refresh();
    } catch (err) {
      setMsg({ tone: "bad", text: errText(err) });
    }
  }

  return (
    <div className="mt-6 space-y-12">
      <div ref={msgRef} role="status" aria-live="polite">{msg ? <Notice tone={msg.tone}>{msg.text}</Notice> : null}</div>
      <form onSubmit={saveCollege} className="grid gap-4 md:grid-cols-3">
        <Field label="Name" htmlFor="c-name"><input id="c-name" name="name" className="input" defaultValue={college.name} required /></Field>
        <Field label="Short name" htmlFor="c-short"><input id="c-short" name="shortName" className="input" defaultValue={college.shortName ?? ""} /></Field>
        <Field label="Established" htmlFor="c-est"><input id="c-est" name="established" className="input" inputMode="numeric" defaultValue={college.established ?? ""} /></Field>
        <Field label="City" htmlFor="c-city"><input id="c-city" name="city" className="input" defaultValue={college.city} /></Field>
        <Field label="State" htmlFor="c-state"><input id="c-state" name="state" className="input" defaultValue={college.state} /></Field>
        <Field label="Type" htmlFor="c-type"><select id="c-type" name="type" className="input" defaultValue={college.type}>{COLLEGE_TYPES.map((t) => <option key={t} value={t}>{COLLEGE_TYPE_LABELS[t]}</option>)}</select></Field>
        <Field label="Primary stream" htmlFor="c-cat"><select id="c-cat" name="category" className="input" defaultValue={college.category}>{STREAMS.map((s) => <option key={s} value={s}>{STREAM_LABELS[s]}</option>)}</select></Field>
        <Field label="Official website" htmlFor="c-web"><input id="c-web" name="website" type="url" className="input" defaultValue={college.website ?? ""} /></Field>
        <Field label="Admissions page" htmlFor="c-adm"><input id="c-adm" name="admissionsUrl" type="url" className="input" defaultValue={college.admissionsUrl ?? ""} /></Field>
        <div className="md:col-span-3"><Field label="Description" htmlFor="c-desc"><textarea id="c-desc" name="description" rows={3} className="input" defaultValue={college.description ?? ""} /></Field></div>
        <Field label="Record status" hint="Verified requires an official source" htmlFor="c-status"><select id="c-status" name="status" className="input" defaultValue={college.status}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></Field>
        <Field label="Source" htmlFor="c-src"><select id="c-src" name="sourceId" className="input" defaultValue={college.sourceId ?? ""}><option value="">None</option>{sources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
        <div className="flex items-end"><Button type="submit">Save institution</Button></div>
      </form>

      <section>
        <h2 className="mb-3 text-xl">Programmes</h2>
        <div className="space-y-3">
          {college.programs.map((p: any) => (
            <form key={p.id} onSubmit={(e) => { e.preventDefault(); saveProgram(p.id, new FormData(e.currentTarget)); }} className="grid items-end gap-2 rounded-md border border-line bg-white/40 p-3 text-sm md:grid-cols-[1.6fr_repeat(6,1fr)_auto]">
              <div><p className="font-medium">{p.degree} · {p.name}</p><p className="text-xs text-ink-4">{p.durationYears} yr · {p._count.eligibility} rules <StatusBadge status={p.feeStatus} verifiedAt={p.verifiedAt} compact /></p></div>
              <Field label="Total fee" htmlFor={`tf-${p.id}`}><input id={`tf-${p.id}`} name="totalFee" className="input" inputMode="numeric" defaultValue={p.totalFee ?? ""} /></Field>
              <Field label="Annual fee" htmlFor={`af-${p.id}`}><input id={`af-${p.id}`} name="annualFee" className="input" inputMode="numeric" defaultValue={p.annualFee ?? ""} /></Field>
              <Field label="Year" htmlFor={`fy-${p.id}`}><input id={`fy-${p.id}`} name="feeAcademicYear" className="input" placeholder="2026-27" defaultValue={p.feeAcademicYear ?? ""} /></Field>
              <Field label="Seats" htmlFor={`se-${p.id}`}><input id={`se-${p.id}`} name="totalSeats" className="input" inputMode="numeric" defaultValue={p.totalSeats ?? ""} /></Field>
              <Field label="Fee status" htmlFor={`fs-${p.id}`}><select id={`fs-${p.id}`} name="feeStatus" className="input" defaultValue={p.feeStatus}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></Field>
              <Field label="Fee source" htmlFor={`fsrc-${p.id}`}><select id={`fsrc-${p.id}`} name="feeSourceId" className="input" defaultValue={p.feeSourceId ?? ""}><option value="">None</option>{officialSources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
              <div className="flex gap-1"><Button size="sm" type="submit">Save</Button><Button size="sm" type="button" variant="ghost" onClick={() => deleteProgram(p.id, p.name)}>Delete</Button></div>
            </form>
          ))}
        </div>
        <form onSubmit={addProgram} className="mt-4 grid items-end gap-2 rounded-md border border-dashed border-line p-3 text-sm md:grid-cols-[1.6fr_1fr_0.7fr_1fr_1fr_1fr_auto]">
          <Field label="New programme name" htmlFor="np-name"><input id="np-name" name="name" className="input" required placeholder="B.Tech Computer Science" /></Field>
          <Field label="Degree" htmlFor="np-deg"><input id="np-deg" name="degree" className="input" required placeholder="B.Tech" /></Field>
          <Field label="Years" htmlFor="np-dur"><input id="np-dur" name="durationYears" className="input" required inputMode="numeric" /></Field>
          <Field label="Total fee" htmlFor="np-tf"><input id="np-tf" name="totalFee" className="input" inputMode="numeric" /></Field>
          <Field label="Annual fee" htmlFor="np-af"><input id="np-af" name="annualFee" className="input" inputMode="numeric" /></Field>
          <Field label="Fee year" htmlFor="np-fy"><input id="np-fy" name="feeAcademicYear" className="input" placeholder="2026-27" /></Field>
          <Button size="sm" type="submit">Add</Button>
        </form>
      </section>

      <section className="grid gap-10 lg:grid-cols-2">
        <div>
          <h2 className="mb-2 text-xl">Reports</h2>
          <ul className="space-y-2 text-sm">
            {college.reports.map((r: any) => <li key={r.id} className="rounded-md border border-line p-3"><span className="font-mono text-xs">{r.status}</span> {r.field ? <span className="text-ink-3">· {r.field}</span> : null}<p className="mt-1">{r.message}</p></li>)}
            {!college.reports.length ? <li className="text-ink-4">No reports.</li> : null}
          </ul>
        </div>
        <div>
          <h2 className="mb-2 text-xl">History</h2>
          <ul className="divide-y divide-line border-y border-line text-sm">
            {college.history.map((h: any) => (
              <li key={h.id} className="py-2">
                <span className="font-mono text-xs">{h.action}</span> <span className="text-xs text-ink-4">{h.actor?.email ?? "system"} · {formatDate(h.createdAt)}</span>
                {h.changes ? <pre className="mt-1 overflow-x-auto whitespace-pre-wrap text-[11px] text-ink-3">{JSON.stringify(h.changes)}</pre> : null}
              </li>
            ))}
            {!college.history.length ? <li className="py-2 text-ink-4">No edits yet.</li> : null}
          </ul>
        </div>
      </section>
    </div>
  );
}
