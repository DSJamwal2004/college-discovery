import Link from "next/link";
import { notFound } from "next/navigation";
import { currentUser } from "@/server/http";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

// Role is re-read from the database on every request. Non-admins get a 404 so the area is not advertised.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user || user.role !== "ADMIN") notFound();
  const nav = [
    ["/admin", "Overview"],
    ["/admin/colleges", "Colleges"],
    ["/admin/reports", "Reports"],
    ["/admin/import", "Import"],
    ["/admin/sources", "Sources"],
    ["/admin/audit", "Audit log"],
  ];
  return (
    <div className="container-page py-8">
      <div className="mb-6 flex flex-wrap items-center gap-4 border-b border-ink pb-3">
        <p className="font-display text-2xl">Data desk</p>
        <nav className="flex flex-wrap gap-1 text-sm" aria-label="Admin">
          {nav.map(([href, label]) => (
            <Link key={href} href={href} className="rounded px-2.5 py-1 text-ink-2 hover:bg-paper-2 hover:text-ink">{label}</Link>
          ))}
        </nav>
        <span className="ml-auto text-xs text-ink-4">Signed in as {user.email}</span>
      </div>
      {children}
    </div>
  );
}
