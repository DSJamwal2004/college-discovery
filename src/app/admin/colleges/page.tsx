import Link from "next/link";
import { listCollegesAdmin } from "@/server/services/admin";
import { StatusBadge } from "@/components/ui";
import { formatDate } from "@/lib/format";

export default async function AdminColleges({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = (await searchParams).q?.slice(0, 80);
  const rows = await listCollegesAdmin(q);
  return (
    <div>
      <form className="mb-4 flex gap-2" role="search">
        <input name="q" defaultValue={q} placeholder="Filter by name or slug" className="input max-w-sm" aria-label="Filter colleges" />
        <button className="rounded-md border border-line px-3 text-sm">Filter</button>
      </form>
      <table className="w-full text-sm">
        <thead><tr className="border-y border-ink text-left text-xs text-ink-3"><th className="py-2">Institution</th><th>Status</th><th className="text-right">Programmes</th><th className="text-right">Reports</th><th className="text-right">Updated</th></tr></thead>
        <tbody className="divide-y divide-line">
          {rows.map((c) => (
            <tr key={c.id}>
              <td className="py-2.5"><Link href={`/admin/colleges/${c.id}`} className="font-medium hover:text-pine-700">{c.name}</Link><span className="block text-xs text-ink-4">{c.city}, {c.state}{c.website ? "" : " · no website"}</span></td>
              <td><StatusBadge status={c.status} /></td>
              <td className="num text-right">{c._count.programs}</td>
              <td className="num text-right">{c._count.reports}</td>
              <td className="text-right text-xs text-ink-3">{formatDate(c.updatedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
