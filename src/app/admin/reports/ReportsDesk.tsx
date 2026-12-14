"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Empty, Notice } from "@/components/ui";
import { api, ClientApiError } from "@/lib/api-client";
import { formatDate, cn } from "@/lib/format";

export function ReportsDesk({ reports, status }: { reports: any[]; status: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  async function resolve(id: string, f: FormData, outcome: "RESOLVED" | "REJECTED") {
    try {
      await api(`/api/admin/reports/${id}`, { method: "PATCH", json: { status: outcome, resolution: f.get("resolution"), markDisputed: f.get("markDisputed") === "on" } });
      router.refresh();
    } catch (e) {
      setError(e instanceof ClientApiError ? e.message : "Failed.");
    }
  }
  return (
    <div>
      <div className="mb-4 flex gap-2 text-sm">
        {["OPEN", "RESOLVED", "REJECTED", "ALL"].map((s) => (
          <Link key={s} href={`/admin/reports?status=${s}`} className={cn("rounded-full border px-3 py-1", status === s ? "border-ink bg-ink text-paper" : "border-line")}>{s.toLowerCase()}</Link>
        ))}
      </div>
      {error ? <Notice tone="bad" className="mb-4">{error}</Notice> : null}
      {!reports.length ? <Empty title="No reports here" /> : null}
      <ul className="space-y-4">
        {reports.map((r) => (
          <li key={r.id} className="rounded-lg border border-line bg-white/50 p-4 text-sm">
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="font-mono text-xs">{r.status}</span>
              {r.college ? <Link className="font-medium link" href={`/admin/colleges/${r.college.id}`}>{r.college.name}</Link> : null}
              {r.program ? <span className="text-ink-3">· {r.program.degree} {r.program.name}</span> : null}
              {r.field ? <span className="text-ink-3">· {r.field}</span> : null}
              <span className="ml-auto text-xs text-ink-4">{r.reporter?.email ?? "anonymous"} · {formatDate(r.createdAt)}</span>
            </div>
            <p className="mt-2 whitespace-pre-line">{r.message}</p>
            {r.evidenceUrl ? <a className="mt-1 inline-block text-xs link break-all" href={r.evidenceUrl} target="_blank" rel="noopener noreferrer nofollow">{r.evidenceUrl}</a> : null}
            {r.status === "OPEN" ? (
              <form className="mt-3 space-y-2" onSubmit={(e) => e.preventDefault()}>
                <textarea name="resolution" required minLength={3} rows={2} className="input" placeholder="What was checked and changed" />
                <label className="flex items-center gap-2 text-xs text-ink-3"><input type="checkbox" name="markDisputed" /> Mark the value as disputed until it is corrected</label>
                <div className="flex gap-2">
                  <Button size="sm" type="button" onClick={(e) => resolve(r.id, new FormData(e.currentTarget.form!), "RESOLVED")}>Resolve</Button>
                  <Button size="sm" type="button" variant="secondary" onClick={(e) => resolve(r.id, new FormData(e.currentTarget.form!), "REJECTED")}>Reject</Button>
                </div>
              </form>
            ) : r.resolution ? <p className="mt-2 text-xs text-ink-3">Resolution: {r.resolution}</p> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
