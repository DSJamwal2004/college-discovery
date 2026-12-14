"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Field, Notice } from "@/components/ui";
import { api, ClientApiError } from "@/lib/api-client";

export function SourceForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    try {
      await api("/api/admin/sources", { method: "POST", json: { name: f.get("name"), publisher: f.get("publisher") || null, url: f.get("url"), kind: f.get("kind"), retrievedAt: f.get("retrievedAt"), notes: f.get("notes") || null } });
      form.reset();
      setError(null);
      router.refresh();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Failed.");
    }
  }
  return (
    <form onSubmit={submit} className="grid items-end gap-3 rounded-lg border border-line p-4 md:grid-cols-3">
      <Field label="Name" htmlFor="s-name"><input id="s-name" name="name" required className="input" placeholder="IIT Bombay — B.Tech fee structure 2026-27" /></Field>
      <Field label="URL (official page)" htmlFor="s-url"><input id="s-url" name="url" type="url" required className="input" /></Field>
      <Field label="Kind" htmlFor="s-kind"><select id="s-kind" name="kind" className="input">{["OFFICIAL_INSTITUTION", "GOVERNMENT", "REGULATOR", "EXAM_BODY", "ADMIN_ENTRY"].map((k) => <option key={k}>{k}</option>)}</select></Field>
      <Field label="Publisher" htmlFor="s-pub"><input id="s-pub" name="publisher" className="input" /></Field>
      <Field label="Retrieved on" htmlFor="s-date"><input id="s-date" name="retrievedAt" type="date" required className="input" /></Field>
      <Button type="submit">Add source</Button>
      {error ? <Notice tone="bad" className="md:col-span-3">{error}</Notice> : null}
    </form>
  );
}
