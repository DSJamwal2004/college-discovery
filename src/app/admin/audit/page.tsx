import { listAudit } from "@/server/services/admin";
import { formatDate } from "@/lib/format";

export default async function AuditPage() {
  const rows = await listAudit(200);
  return (
    <table className="w-full text-sm">
      <thead><tr className="border-y border-ink text-left text-xs text-ink-3"><th className="py-2">When</th><th>Who</th><th>Action</th><th>Entity</th><th>Changes</th></tr></thead>
      <tbody className="divide-y divide-line align-top">
        {rows.map((a) => (
          <tr key={a.id}>
            <td className="whitespace-nowrap py-2 pr-3 text-xs">{formatDate(a.createdAt)}</td>
            <td className="pr-3 text-xs">{a.actor?.email ?? "system"}</td>
            <td className="pr-3 font-mono text-xs">{a.action}</td>
            <td className="pr-3 font-mono text-[11px] text-ink-3">{a.entityType}:{a.entityId.slice(0, 10)}</td>
            <td><pre className="max-w-md overflow-x-auto whitespace-pre-wrap text-[11px] text-ink-3">{a.changes ? JSON.stringify(a.changes) : ""}</pre></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
