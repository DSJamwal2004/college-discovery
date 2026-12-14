import Link from "next/link";
import { notFound } from "next/navigation";
import { getCollegeAdmin, listSources } from "@/server/services/admin";
import { CollegeEditor } from "./CollegeEditor";

export default async function AdminCollege({ params }: { params: Promise<{ id: string }> }) {
  const [college, sources] = await Promise.all([getCollegeAdmin((await params).id).catch(() => null), listSources()]);
  if (!college) notFound();
  return (
    <div>
      <p className="text-sm text-ink-3"><Link href="/admin/colleges" className="link">Colleges</Link> / <Link href={`/colleges/${college.slug}`} className="link">public page</Link></p>
      <h1 className="mt-1 text-3xl">{college.name}</h1>
      <CollegeEditor college={JSON.parse(JSON.stringify(college))} sources={JSON.parse(JSON.stringify(sources))} />
    </div>
  );
}
