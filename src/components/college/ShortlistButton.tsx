"use client";

import { useSession } from "next-auth/react";
import { useRouter, usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Bookmark, BookmarkCheck } from "lucide-react";
import { buttonClass } from "@/components/ui";
import { api } from "@/lib/api-client";

// One shared fetch of the user's shortlist ids per page load.
let cache: Promise<Set<string>> | null = null;
function shortlistIds() {
  cache ??= api<{ collegeId: string }[]>("/api/me/shortlist")
    .then((r) => new Set(r.data.map((x) => x.collegeId)))
    .catch(() => new Set<string>());
  return cache;
}

export function ShortlistButton({ collegeId, compact }: { collegeId: string; compact?: boolean }) {
  const { status } = useSession();
  const router = useRouter();
  const path = usePathname();
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (status === "authenticated") shortlistIds().then((s) => setSaved(s.has(collegeId)));
  }, [status, collegeId]);

  async function toggle() {
    if (status !== "authenticated") return router.push(`/login?next=${encodeURIComponent(path ?? "/")}`);
    setBusy(true);
    try {
      if (saved) await api(`/api/me/shortlist/${collegeId}`, { method: "DELETE" });
      else await api("/api/me/shortlist", { method: "POST", json: { collegeId } });
      const s = await shortlistIds();
      if (saved) s.delete(collegeId);
      else s.add(collegeId);
      setSaved(!saved);
    } finally {
      setBusy(false);
    }
  }

  const Icon = saved ? BookmarkCheck : Bookmark;
  return (
    <button type="button" onClick={toggle} disabled={busy} aria-pressed={saved} className={buttonClass(saved ? "primary" : "secondary", "sm")} title={saved ? "Remove from shortlist" : "Save to shortlist"}>
      <Icon size={15} aria-hidden />
      {compact ? <span className="sr-only">{saved ? "Shortlisted" : "Shortlist"}</span> : saved ? "Shortlisted" : "Shortlist"}
    </button>
  );
}
