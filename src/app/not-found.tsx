// src/app/not-found.tsx
import Link from "next/link";
import { Button } from "@/components/ui";
import { GraduationCap } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center px-4 text-center">
      <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mb-6">
        <GraduationCap className="w-8 h-8 text-slate-400" />
      </div>
      <h1 className="text-6xl font-bold text-slate-900 mb-2">404</h1>
      <h2 className="text-xl font-semibold text-slate-700 mb-2">Page not found</h2>
      <p className="text-slate-500 max-w-sm mb-8">
        The page you're looking for doesn't exist or has been moved.
      </p>
      <div className="flex gap-3">
        <Link href="/">
          <Button>Go home</Button>
        </Link>
        <Link href="/colleges">
          <Button variant="outline">Browse Colleges</Button>
        </Link>
      </div>
    </div>
  );
}
