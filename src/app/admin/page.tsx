import Link from "next/link";
import { dashboard } from "@/server/services/admin";
import { Card } from "@/components/ui";
import { formatDate } from "@/lib/format";

export default async function AdminHome() {
  const d = await dashboard();
  const pct = (n: number | undefined, total: number) => (total ? Math.round(((n ?? 0) / total) * 100) : 0);
  const feeTotal = Object.values(d.status.fees).reduce((a, b) => a + (b as number), 0);
  const ruleTotal = Object.values(d.status.eligibility).reduce((a, b) => a + (b as number), 0);
  return (
    <div className="space-y-10">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Institutions", d.totals.colleges, `${pct(d.status.colleges.VERIFIED, d.totals.colleges)}% verified`],
          ["Programmes", d.totals.programs, `${pct(d.status.fees.VERIFIED, feeTotal)}% of fees verified`],
          ["Eligibility rules", ruleTotal, `${pct(d.status.eligibility.VERIFIED, ruleTotal)}% verified`],
          ["Open reports", d.totals.openReports, d.totals.openReports ? "needs review" : "all clear"],
        ].map(([label, n, sub]) => (
          <Card key={label as string} className="p-4">
            <p className="text-xs text-ink-3">{label}</p>
            <p className="num mt-1 text-3xl">{n}</p>
            <p className="text-xs text-ink-4">{sub}</p>
          </Card>
        ))}
      </div>
      <section>
        <h2 className="mb-3 text-xl">Data gaps</h2>
        <ul className="grid gap-2 text-sm sm:grid-cols-2">
          {[
            ["Institutions without a website", d.gaps.missingWebsite],
            ["Programmes without any fee", d.gaps.missingFees],
            ["Fees without an academic year", d.gaps.feesWithoutAcademicYear],
            ["Programmes without eligibility rules", d.gaps.programsWithoutEligibility],
            ["Verified fees older than a year", d.gaps.staleVerifiedFees],
          ].map(([label, n]) => (
            <li key={label as string} className="flex justify-between rounded-md border border-line px-3 py-2"><span>{label}</span><span className="num">{n}</span></li>
          ))}
        </ul>
      </section>
      <section className="grid gap-10 lg:grid-cols-2">
        <div>
          <div className="mb-2 flex justify-between"><h2 className="text-xl">Recent changes</h2><Link href="/admin/audit" className="text-sm link">All</Link></div>
          <ul className="divide-y divide-line border-y border-line text-sm">
            {d.recentAudit.map((a) => <li key={a.id} className="flex gap-3 py-2"><span className="font-mono text-xs text-ink-3">{a.action}</span><span className="flex-1 truncate text-ink-3">{a.actor?.email ?? "system"}</span><span className="text-xs text-ink-4">{formatDate(a.createdAt)}</span></li>)}
            {!d.recentAudit.length ? <li className="py-2 text-ink-4">No changes yet.</li> : null}
          </ul>
        </div>
        <div>
          <div className="mb-2 flex justify-between"><h2 className="text-xl">Imports</h2><Link href="/admin/import" className="text-sm link">New import</Link></div>
          <ul className="divide-y divide-line border-y border-line text-sm">
            {d.imports.map((j) => <li key={j.id} className="flex gap-3 py-2"><span className="font-mono text-xs">{j.status}</span><span className="flex-1 truncate">{j.filename ?? j.kind}</span><span className="num text-xs text-ink-3">+{j.created} ~{j.updated} ✕{j.failed}</span></li>)}
            {!d.imports.length ? <li className="py-2 text-ink-4">No imports yet.</li> : null}
          </ul>
        </div>
      </section>
    </div>
  );
}
