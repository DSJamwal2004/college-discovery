"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { useState } from "react";
import { Button, Field, Notice } from "@/components/ui";
import { api, ClientApiError } from "@/lib/api-client";

/** Only same-site relative paths are accepted as post-login destinations. */
function safeNext(v: string | null) {
  return v && v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/\\") ? v : "/dashboard";
}

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const sp = useSearchParams();
  const next = safeNext(sp.get("next"));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email") ?? "");
    const password = String(f.get("password") ?? "");
    setBusy(true);
    setError(null);
    setFieldErrors({});
    try {
      if (mode === "register") {
        await api("/api/auth/register", { method: "POST", json: { name: f.get("name"), email, password } });
      }
      const res = await signIn("credentials", { email, password, redirect: false });
      if (!res || res.error) {
        setError(res?.error && res.error !== "CredentialsSignin" ? res.error : "Email or password is incorrect.");
        return;
      }
      router.push(next);
      router.refresh();
    } catch (err) {
      if (err instanceof ClientApiError) {
        setError(err.message);
        const d = err.details as { fieldErrors?: Record<string, string[]> } | undefined;
        if (d?.fieldErrors) setFieldErrors(d.fieldErrors);
      } else setError("Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container-page flex justify-center py-16">
      <div className="w-full max-w-sm">
        <h1 className="text-4xl">{mode === "login" ? "Sign in" : "Create an account"}</h1>
        <p className="mt-2 text-sm text-ink-3">
          {mode === "login"
            ? "Your shortlist, saved comparisons and profile live here."
            : "Free. Used only to keep your shortlist, comparisons and profile. You can export or delete everything at any time."}
        </p>
        <form onSubmit={submit} className="mt-8 space-y-4" noValidate>
          {mode === "register" ? (
            <Field label="Name" htmlFor="name" error={fieldErrors.name?.[0]}>
              <input id="name" name="name" className="input" autoComplete="name" required minLength={2} maxLength={80} />
            </Field>
          ) : null}
          <Field label="Email" htmlFor="email" error={fieldErrors.email?.[0]}>
            <input id="email" name="email" type="email" className="input" autoComplete="email" required />
          </Field>
          <Field label="Password" htmlFor="password" hint={mode === "register" ? "At least 8 characters" : undefined} error={fieldErrors.password?.[0]}>
            <input id="password" name="password" type="password" className="input" autoComplete={mode === "login" ? "current-password" : "new-password"} required minLength={mode === "register" ? 8 : 1} />
          </Field>
          {error ? <Notice tone="bad">{error}</Notice> : null}
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}
          </Button>
        </form>
        <p className="mt-6 text-sm text-ink-3">
          {mode === "login" ? (
            <>New here? <Link className="link" href={`/register?next=${encodeURIComponent(next)}`}>Create an account</Link></>
          ) : (
            <>Already registered? <Link className="link" href={`/login?next=${encodeURIComponent(next)}`}>Sign in</Link></>
          )}
        </p>
        <p className="mt-2 text-xs text-ink-4">Browsing, search, comparison and the assistant work without an account.</p>
      </div>
    </div>
  );
}
