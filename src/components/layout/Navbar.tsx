// src/components/layout/Navbar.tsx
"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui";
import { GraduationCap, BookmarkCheck, GitCompare, Menu, X, LogOut, User } from "lucide-react";

export function Navbar() {
  const { data: session, status } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { href: "/colleges", label: "Colleges", icon: GraduationCap },
    { href: "/compare", label: "Compare", icon: GitCompare },
  ];

  const authLinks = session
    ? [{ href: "/saved", label: "Saved", icon: BookmarkCheck }]
    : [];

  const allLinks = [...navLinks, ...authLinks];

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 group">
            <div className="w-8 h-8 bg-navy-900 rounded-lg flex items-center justify-center group-hover:bg-navy-800 transition-colors">
              <GraduationCap className="w-4.5 h-4.5 text-amber-400" />
            </div>
            <span className="font-bold text-navy-900 text-lg tracking-tight">
              Admit<span className="text-amber-500">IQ</span>
            </span>
          </Link>

          {/* Desktop nav */}
          <div className="hidden md:flex items-center gap-1">
            {allLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                  pathname.startsWith(link.href)
                    ? "bg-navy-50 text-navy-900"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                )}
              >
                <link.icon className="w-4 h-4" />
                {link.label}
              </Link>
            ))}
          </div>

          {/* Auth */}
          <div className="hidden md:flex items-center gap-2">
            {status === "loading" ? (
              <div className="w-20 h-8 bg-slate-200 rounded animate-pulse" />
            ) : session ? (
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="w-6 h-6 bg-navy-900 rounded-full flex items-center justify-center">
                    <User className="w-3.5 h-3.5 text-white" />
                  </div>
                  <span className="text-sm font-medium text-slate-700 max-w-[120px] truncate">
                    {session.user.name ?? session.user.email}
                  </span>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => signOut({ callbackUrl: "/" })}
                  className="text-slate-500"
                >
                  <LogOut className="w-4 h-4" />
                </Button>
              </div>
            ) : (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => router.push("/login")}
                >
                  Sign in
                </Button>
                <Button size="sm" onClick={() => router.push("/register")}>
                  Get started
                </Button>
              </>
            )}
          </div>

          {/* Mobile toggle */}
          <button
            className="md:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
            onClick={() => setMobileOpen(!mobileOpen)}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile menu */}
        {mobileOpen && (
          <div className="md:hidden py-3 border-t border-slate-200 animate-fade-in">
            <div className="flex flex-col gap-1">
              {allLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium",
                    pathname.startsWith(link.href)
                      ? "bg-navy-50 text-navy-900"
                      : "text-slate-600 hover:bg-slate-100"
                  )}
                >
                  <link.icon className="w-4 h-4" />
                  {link.label}
                </Link>
              ))}
              <div className="mt-2 pt-2 border-t border-slate-200 flex flex-col gap-2">
                {session ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => signOut({ callbackUrl: "/" })}
                    className="justify-start"
                  >
                    <LogOut className="w-4 h-4" />
                    Sign out
                  </Button>
                ) : (
                  <>
                    <Button variant="outline" size="sm" onClick={() => { router.push("/login"); setMobileOpen(false); }}>
                      Sign in
                    </Button>
                    <Button size="sm" onClick={() => { router.push("/register"); setMobileOpen(false); }}>
                      Get started
                    </Button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </nav>
    </header>
  );
}
