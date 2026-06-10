// src/app/saved/page.tsx
"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Bookmark, GitCompare, Trash2, ChevronRight, Lock } from "lucide-react";
import { CollegeCard } from "@/components/college/CollegeCard";
import { EmptyState, Button, Spinner, Card } from "@/components/ui";
import type { CollegeListItem } from "@/types";

interface SavedComparison {
  id: string;
  title: string | null;
  createdAt: string;
  collegeA: { id: string; name: string; slug: string; city: string; state: string };
  collegeB: { id: string; name: string; slug: string; city: string; state: string };
  collegeC?: { id: string; name: string; slug: string; city: string; state: string } | null;
}

export default function SavedPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [colleges, setColleges] = useState<CollegeListItem[]>([]);
  const [comparisons, setComparisons] = useState<SavedComparison[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login?callbackUrl=/saved");
      return;
    }
    if (status !== "authenticated") return;

    Promise.all([
      fetch("/api/saved").then((r) => r.json()),
      fetch("/api/saved/comparisons").then((r) => r.json()),
    ])
      .then(([savedColleges, savedComparisons]) => {
        setColleges(Array.isArray(savedColleges) ? savedColleges : []);
        setComparisons(Array.isArray(savedComparisons) ? savedComparisons : []);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [status, router]);

  const unsaveCollege = async (collegeId: string) => {
    setColleges((prev) => prev.filter((c) => c.id !== collegeId));
    await fetch(`/api/saved?collegeId=${collegeId}`, { method: "DELETE" });
  };

  const deleteComparison = async (id: string) => {
    setComparisons((prev) => prev.filter((c) => c.id !== id));
    await fetch(`/api/saved/comparisons?id=${id}`, { method: "DELETE" });
  };

  if (status === "loading" || loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Spinner className="w-8 h-8 text-navy-700" />
      </div>
    );
  }

  if (!session) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <EmptyState
          icon={<Lock className="w-8 h-8" />}
          title="Sign in to view saved colleges"
          description="Create a free account to save your favourite colleges and comparisons."
          action={
            <Link href="/login">
              <Button>Sign in</Button>
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="text-2xl font-bold text-slate-900 mb-1">My Saved Items</h1>
      <p className="text-slate-500 text-sm mb-8">
        {colleges.length} saved college{colleges.length !== 1 ? "s" : ""} · {comparisons.length} saved comparison{comparisons.length !== 1 ? "s" : ""}
      </p>

      {/* Saved Colleges */}
      <section className="mb-12">
        <div className="flex items-center gap-2 mb-5">
          <Bookmark className="w-5 h-5 text-navy-700" />
          <h2 className="font-semibold text-slate-900 text-lg">Saved Colleges</h2>
          <span className="ml-auto text-sm text-slate-500">{colleges.length} colleges</span>
        </div>

        {colleges.length === 0 ? (
          <EmptyState
            icon={<Bookmark className="w-7 h-7" />}
            title="No saved colleges yet"
            description="Browse colleges and click the bookmark icon to save them here."
            action={
              <Link href="/colleges">
                <Button variant="outline" size="sm">Browse Colleges</Button>
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {colleges.map((college) => (
              <div key={college.id} className="relative group">
                <CollegeCard
                  college={college}
                  saved={true}
                  onSave={() => unsaveCollege(college.id)}
                />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Saved Comparisons */}
      <section>
        <div className="flex items-center gap-2 mb-5">
          <GitCompare className="w-5 h-5 text-navy-700" />
          <h2 className="font-semibold text-slate-900 text-lg">Saved Comparisons</h2>
          <span className="ml-auto text-sm text-slate-500">{comparisons.length} comparisons</span>
        </div>

        {comparisons.length === 0 ? (
          <EmptyState
            icon={<GitCompare className="w-7 h-7" />}
            title="No saved comparisons yet"
            description="Compare colleges and save your comparison to revisit it later."
            action={
              <Link href="/compare">
                <Button variant="outline" size="sm">Start Comparing</Button>
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {comparisons.map((comp) => {
              const ids = [comp.collegeA.id, comp.collegeB.id, comp.collegeC?.id]
                .filter(Boolean)
                .join("&id=");

              return (
                <Card key={comp.id} className="flex flex-col gap-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-semibold text-slate-900">
                        {comp.title ?? "Comparison"}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {new Date(comp.createdAt).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </p>
                    </div>
                    <button
                      onClick={() => deleteComparison(comp.id)}
                      className="p-1.5 rounded text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors"
                      title="Delete comparison"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    {[comp.collegeA, comp.collegeB, comp.collegeC]
                      .filter(Boolean)
                      .map((c) => (
                        <Link
                          key={c!.id}
                          href={`/colleges/${c!.slug}`}
                          className="flex items-center gap-2 text-sm text-slate-700 hover:text-navy-700 group/link"
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-navy-300 flex-shrink-0" />
                          <span className="font-medium group-hover/link:underline">{c!.name}</span>
                          <span className="text-slate-400 text-xs">
                            {c!.city}, {c!.state}
                          </span>
                        </Link>
                      ))}
                  </div>

                  <Link
                    href={`/compare?id=${ids}`}
                    className="flex items-center justify-center gap-1.5 py-2 text-sm font-medium text-navy-700 border border-navy-200 rounded-lg hover:bg-navy-50 transition-colors"
                  >
                    <GitCompare className="w-3.5 h-3.5" />
                    View Comparison
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Link>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
