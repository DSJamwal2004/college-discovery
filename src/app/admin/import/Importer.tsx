"use client";

import { useState } from "react";
import { Button, Notice } from "@/components/ui";
import { api, ClientApiError } from "@/lib/api-client";

interface Outcome { jobId: string; status: string; totalRows: number; created: number; updated: number; failed: number; errors: { row: number; message: string }[] }

export function Importer({ columns }: { columns: string[] }) {
  const [csv, setCsv] = useState("");
  const [filename, setFilename] = useState<string | null>(null);
  const [result, setResult] = useState<(Outcome & { dryRun: boolean }) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(dryRun: boolean) {
    setBusy(true);
    setError(null);
    try {
      const { data } = await api<Outcome>("/api/admin/import", { method: "POST", json: { csv, filename, dryRun } });
      setResult({ ...data, dryRun });
    } catch (e) {
      setError(e instanceof ClientApiError ? e.message : "Import failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-4xl space-y-4">
      <h1 className="text-3xl">Import programmes (CSV)</h1>
      <Notice>
        Imported values are always stored as <strong>unverified</strong>. A source URL is recorded for traceability; an editor must check it before marking anything verified. Institutions match on slug, else name + city; programmes on degree + name. Run a dry run first.
      </Notice>
      <p className="text-xs text-ink-3">Columns: <code className="font-mono">{columns.join(", ")}</code></p>
      <input type="file" accept=".csv,text/csv" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; if (f.size > 2_000_000) return setError("Files over 2 MB are not accepted."); setFilename(f.name); setCsv(await f.text()); setResult(null); }} className="text-sm" />
      <textarea value={csv} onChange={(e) => { setCsv(e.target.value); setResult(null); }} rows={10} className="input font-mono text-xs" placeholder="…or paste CSV here" aria-label="CSV content" />
      <div className="flex gap-2">
        <Button variant="secondary" disabled={!csv || busy} onClick={() => run(true)}>Dry run</Button>
        <Button disabled={!csv || busy || !result?.dryRun || result.failed === result.totalRows} onClick={() => run(false)}>Import</Button>
      </div>
      {error ? <Notice tone="bad">{error}</Notice> : null}
      {result ? (
        <div className="rounded-lg border border-line p-4 text-sm">
          <p className="font-medium">{result.dryRun ? "Dry run" : "Import"}: {result.status} — {result.totalRows} rows{result.dryRun ? "" : `, ${result.created} created, ${result.updated} updated`}, {result.failed} failed</p>
          {result.errors.length ? (
            <ul className="mt-2 max-h-64 space-y-1 overflow-auto font-mono text-xs text-brick-700">
              {result.errors.map((e, i) => <li key={i}>row {e.row}: {e.message}</li>)}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
