"use client";

import { useState } from "react";
import { Button, Field, Notice } from "@/components/ui";
import { api, ClientApiError } from "@/lib/api-client";

export function ReportForm({ collegeId, programs }: { collegeId: string; programs: { id: string; label: string }[] }) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setState("sending");
    setError(null);
    try {
      await api("/api/reports", {
        method: "POST",
        json: {
          collegeId,
          programId: (f.get("programId") as string) || undefined,
          field: (f.get("field") as string) || undefined,
          message: f.get("message"),
          evidenceUrl: (f.get("evidenceUrl") as string) || undefined,
        },
      });
      setState("sent");
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not send the report.");
      setState("idle");
    }
  }

  if (state === "sent") return <Notice tone="good">Thank you. An editor will check the report against the official source.</Notice>;
  if (!open)
    return (
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        Report incorrect information
      </Button>
    );
  return (
    <form onSubmit={submit} className="space-y-3 rounded-lg border border-line bg-white/50 p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="About" htmlFor="r-prog">
          <select id="r-prog" name="programId" className="input">
            <option value="">The institution in general</option>
            {programs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Which detail" htmlFor="r-field">
          <select id="r-field" name="field" className="input">
            {["Fees", "Eligibility", "Ranking", "Placements", "Contact details", "Name or location", "Other"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="What is wrong?" htmlFor="r-msg">
        <textarea id="r-msg" name="message" required minLength={10} maxLength={2000} rows={3} className="input" />
      </Field>
      <Field label="Official link showing the correct value (optional)" htmlFor="r-url">
        <input id="r-url" name="evidenceUrl" type="url" className="input" placeholder="https://" />
      </Field>
      {error ? <p className="text-sm text-brick-600">{error}</p> : null}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={state === "sending"}>
          {state === "sending" ? "Sending…" : "Send report"}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
