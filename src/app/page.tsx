// src/app/page.tsx
import Link from "next/link";
import { db } from "@/lib/db";
import { CollegeCard } from "@/components/college/CollegeCard";
import { Button } from "@/components/ui";
import { Search, GitCompare, Bookmark, TrendingUp, Star, School } from "lucide-react";
import type { CollegeListItem } from "@/types";

async function getFeaturedColleges(): Promise<CollegeListItem[]> {
  return db.college.findMany({
    where: { ranking: { lte: 6 } },
    orderBy: { ranking: "asc" },
    take: 6,
    select: {
      id: true,
      name: true,
      slug: true,
      shortName: true,
      logo: true,
      city: true,
      state: true,
      type: true,
      category: true,
      ranking: true,
      overallRating: true,
      totalFees: true,
      avgPackage: true,
      reviewCount: true,
      naacGrade: true,
      established: true,
      acceptanceRate: true,
      highestPackage: true,
      description: true,
    },
  });
}

async function getStats() {
  const [totalColleges, totalReviews, statesCount] = await Promise.all([
    db.college.count(),
    db.review.count(),
    db.college.groupBy({ by: ["state"] }).then((r) => r.length),
  ]);
  return { totalColleges, totalReviews, statesCount };
}

export default async function HomePage() {
  const [featured, stats] = await Promise.all([
    getFeaturedColleges(),
    getStats(),
  ]);

  return (
    <div>
      {/* Hero */}
      <section className="bg-navy-950 text-white py-20 px-4 relative overflow-hidden">
        {/* Subtle grid pattern */}
        <div
          className="absolute inset-0 opacity-5"
          style={{
            backgroundImage:
              "linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)",
            backgroundSize: "40px 40px",
          }}
        />
        <div className="max-w-4xl mx-auto text-center relative">
          <div className="inline-flex items-center gap-2 bg-amber-500/10 border border-amber-500/30 rounded-full px-4 py-1.5 mb-6">
            <Star className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-amber-300 text-sm font-medium">
              {stats.totalColleges}+ colleges across {stats.statesCount} states
            </span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold leading-tight mb-6">
            Find your perfect{" "}
            <span className="text-amber-400">college</span>
            <br />
            with confidence
          </h1>

          <p className="text-slate-400 text-lg max-w-2xl mx-auto mb-10 leading-relaxed">
            Compare placements, fees, and ratings across India's top institutions.
            Make an informed decision with real data, not guesswork.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link href="/colleges">
              <Button size="lg" className="bg-amber-500 text-amber-950 hover:bg-amber-400 font-semibold w-full sm:w-auto">
                <Search className="w-4 h-4" />
                Explore Colleges
              </Button>
            </Link>
            <Link href="/compare">
              <Button
                size="lg"
                variant="outline"
                className="border-white/20 text-white hover:bg-white/10 w-full sm:w-auto"
              >
                <GitCompare className="w-4 h-4" />
                Compare Colleges
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Stats bar */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-6">
            {[
              { label: "Colleges Listed", value: `${stats.totalColleges}+`, icon: School },
              { label: "Student Reviews", value: `${stats.totalReviews}+`, icon: Star },
              { label: "States Covered", value: `${stats.statesCount}+`, icon: TrendingUp },
              { label: "Comparisons Made", value: "Daily", icon: GitCompare },
            ].map((stat) => (
              <div key={stat.label} className="flex items-center gap-3">
                <div className="w-10 h-10 bg-navy-50 rounded-lg flex items-center justify-center flex-shrink-0">
                  <stat.icon className="w-5 h-5 text-navy-700" />
                </div>
                <div>
                  <div className="font-bold text-xl text-slate-900">{stat.value}</div>
                  <div className="text-xs text-slate-500">{stat.label}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-16 px-4 bg-slate-50">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-3">
              Everything you need to decide
            </h2>
            <p className="text-slate-600 max-w-xl mx-auto">
              We aggregate placements, fees, ratings, and course data so you can compare apples to apples.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                icon: Search,
                title: "Smart Search & Filters",
                desc: "Filter by category, type, location, fees, and ratings. Find exactly what you're looking for in seconds.",
                href: "/colleges",
                cta: "Search now →",
              },
              {
                icon: GitCompare,
                title: "Side-by-Side Compare",
                desc: "Compare up to 3 colleges on placements, fees, ratings, facilities, and courses — all in one view.",
                href: "/compare",
                cta: "Start comparing →",
              },
              {
                icon: Bookmark,
                title: "Save & Track",
                desc: "Create an account to save colleges and comparisons. Keep your shortlist organized across sessions.",
                href: "/register",
                cta: "Create account →",
              },
            ].map((feature) => (
              <Link
                key={feature.title}
                href={feature.href}
                className="group bg-white border border-slate-200 rounded-xl p-6 hover:shadow-md transition-all hover:border-navy-200"
              >
                <div className="w-12 h-12 bg-navy-50 rounded-xl flex items-center justify-center mb-4 group-hover:bg-navy-100 transition-colors">
                  <feature.icon className="w-6 h-6 text-navy-700" />
                </div>
                <h3 className="font-semibold text-slate-900 mb-2">{feature.title}</h3>
                <p className="text-slate-600 text-sm leading-relaxed mb-4">{feature.desc}</p>
                <span className="text-navy-700 text-sm font-medium group-hover:underline">
                  {feature.cta}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Featured colleges */}
      <section className="py-16 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">Top Ranked Colleges</h2>
              <p className="text-slate-500 text-sm mt-1">Based on NIRF rankings</p>
            </div>
            <Link href="/colleges">
              <Button variant="outline" size="sm">
                View all →
              </Button>
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {featured.map((college) => (
              <CollegeCard key={college.id} college={college} />
            ))}
          </div>
        </div>
      </section>

      {/* CTA banner */}
      <section className="py-16 px-4 bg-navy-900">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-2xl sm:text-3xl font-bold text-white mb-4">
            Ready to find your dream college?
          </h2>
          <p className="text-slate-400 mb-8">
            Join thousands of students who use AdmitIQ to make smarter admission decisions.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link href="/colleges">
              <Button size="lg" className="bg-amber-500 text-amber-950 hover:bg-amber-400 font-semibold w-full sm:w-auto">
                Browse Colleges
              </Button>
            </Link>
            <Link href="/register">
              <Button size="lg" variant="outline" className="border-white/20 text-white hover:bg-white/10 w-full sm:w-auto">
                Create Free Account
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
