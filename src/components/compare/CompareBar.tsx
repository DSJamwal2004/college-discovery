// src/components/compare/CompareBar.tsx
"use client";

import { useRouter } from "next/navigation";
import { GitCompare, X } from "lucide-react";
import { useCompare } from "@/hooks/useCompare";
import { Button } from "@/components/ui";

export function CompareBar() {
  const { compareIds, compareColleges, remove, clear } = useCompare();
  const router = useRouter();

  if (compareIds.length === 0) return null;

  const handleCompare = () => {
    router.push(`/compare?${compareIds.map((id) => `id=${id}`).join("&")}`);
  };

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 animate-slide-up">
      <div className="bg-navy-950 text-white rounded-2xl shadow-2xl px-4 py-3 flex items-center gap-4 max-w-2xl w-[calc(100vw-2rem)]">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <GitCompare className="w-4 h-4 text-amber-400 flex-shrink-0" />
          <span className="text-sm font-medium text-slate-300 flex-shrink-0">
            Compare ({compareIds.length}/3):
          </span>
          <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
            {compareColleges.map((c) => (
              <span
                key={c.id}
                className="inline-flex items-center gap-1 bg-white/10 text-white text-xs font-medium px-2 py-1 rounded-lg"
              >
                <span className="truncate max-w-[120px]">{c.name ?? c.id}</span>
                <button
                  onClick={() => remove(c.id)}
                  className="text-slate-400 hover:text-white ml-0.5"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            onClick={clear}
            className="text-xs text-slate-400 hover:text-white"
          >
            Clear
          </button>
          <Button
            size="sm"
            onClick={handleCompare}
            disabled={compareIds.length < 2}
            className="bg-amber-500 text-amber-950 hover:bg-amber-400 font-semibold"
          >
            Compare Now
          </Button>
        </div>
      </div>
    </div>
  );
}
