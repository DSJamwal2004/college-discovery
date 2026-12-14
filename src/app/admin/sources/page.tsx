import { listSources } from "@/server/services/admin";
import { SourceForm } from "./SourceForm";
import { formatDate } from "@/lib/format";

export default async function SourcesPage() {
  const sources = await listSources();
  return (
    <div className="space-y-8">
      <SourceForm />
      <table className="w-full text-sm">
        <thead><tr className="border-y border-ink text-left text-xs text-ink-3"><th className="py-2">Source</th><th>Kind</th><th>Retrieved</th></tr></thead>
        <tbody className="divide-y divide-line">
          {sources.map((s) => (
            <tr key={s.id}><td className="py-2"><a href={s.url} className="link" target="_blank" rel="noopener noreferrer">{s.name}</a>{s.publisher ? <span className="block text-xs text-ink-4">{s.publisher}</span> : null}</td><td className="font-mono text-xs">{s.kind}</td><td className="text-xs">{formatDate(s.retrievedAt)}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
