"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { cn } from "@/lib/format";
import { buttonClass } from "@/components/ui";

const NAV = [
  { href: "/discover", label: "Discover" },
  { href: "/courses", label: "Courses" },
  { href: "/exams", label: "Exams" },
  { href: "/compare", label: "Compare" },
  { href: "/recommend", label: "Match me" },
  { href: "/assistant", label: "Ask" },
];

export function Header() {
  const path = usePathname();
  const { data: session, status } = useSession();
  // The menu belongs to the page it was opened on, so navigating closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn !== null && openOn === path;
  const isAdmin = session?.user?.role === "ADMIN";

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/90 backdrop-blur supports-[backdrop-filter]:bg-paper/75">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:rounded focus:bg-ink focus:px-3 focus:py-1 focus:text-paper">
        Skip to content
      </a>
      <div className="container-page flex h-14 items-center gap-6">
        <Link href="/" className="flex items-baseline gap-1.5" aria-label="AdmitIQ home">
          <span className="font-display text-[22px] font-semibold leading-none tracking-tight">AdmitIQ</span>
          <span className="hidden font-mono text-[10px] uppercase tracking-[0.18em] text-ink-3 sm:inline">almanac</span>
        </Link>
        <nav className="hidden flex-1 items-center gap-1 md:flex" aria-label="Main">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={cn("rounded px-2.5 py-1.5 text-sm text-ink-2 hover:text-ink", path?.startsWith(n.href) && "bg-paper-2 text-ink")}
              aria-current={path?.startsWith(n.href) ? "page" : undefined}
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto hidden items-center gap-2 md:flex">
          {status === "authenticated" ? (
            <>
              {isAdmin ? (
                <Link href="/admin" className="rounded px-2.5 py-1.5 text-sm text-ink-2 hover:text-ink">
                  Admin
                </Link>
              ) : null}
              <Link href="/dashboard" className={buttonClass("secondary", "sm")}>
                My dashboard
              </Link>
              <button onClick={() => signOut({ callbackUrl: "/" })} className={buttonClass("ghost", "sm")}>
                Sign out
              </button>
            </>
          ) : status === "unauthenticated" ? (
            <>
              <Link href="/login" className={buttonClass("ghost", "sm")}>
                Sign in
              </Link>
              <Link href="/register" className={buttonClass("primary", "sm")}>
                Create account
              </Link>
            </>
          ) : null}
        </div>
        <button className="ml-auto rounded p-2 md:hidden" onClick={() => setOpenOn(open ? null : path)} aria-expanded={open} aria-controls="mobile-nav" aria-label="Menu">
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>
      {open ? (
        <nav id="mobile-nav" className="border-t border-line bg-paper md:hidden" aria-label="Mobile">
          <div className="container-page grid gap-1 py-3">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className="rounded px-2 py-2 text-[15px] hover:bg-paper-2">
                {n.label}
              </Link>
            ))}
            <div className="rule my-2" />
            {status === "authenticated" ? (
              <>
                {isAdmin ? <Link href="/admin" className="rounded px-2 py-2 hover:bg-paper-2">Admin</Link> : null}
                <Link href="/dashboard" className="rounded px-2 py-2 hover:bg-paper-2">My dashboard</Link>
                <button onClick={() => signOut({ callbackUrl: "/" })} className="rounded px-2 py-2 text-left hover:bg-paper-2">Sign out</button>
              </>
            ) : (
              <>
                <Link href="/login" className="rounded px-2 py-2 hover:bg-paper-2">Sign in</Link>
                <Link href="/register" className="rounded px-2 py-2 hover:bg-paper-2">Create account</Link>
              </>
            )}
          </div>
        </nav>
      ) : null}
    </header>
  );
}
