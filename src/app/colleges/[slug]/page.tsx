// src/app/colleges/[slug]/page.tsx
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { CollegeDetailClient } from "./CollegeDetailClient";

interface PageProps {
  params: { slug: string };
}

async function getCollege(slug: string) {
  return db.college.findUnique({
    where: { slug },
    include: {
      courses: { orderBy: [{ degree: "asc" }, { name: "asc" }] },
      placementStats: { orderBy: { year: "desc" }, take: 3 },
      reviews: {
        orderBy: { createdAt: "desc" },
        take: 10,
        include: { user: { select: { id: true, name: true, image: true } } },
      },
      highlights: { orderBy: { order: "asc" } },
      facilities: { orderBy: { name: "asc" } },
      _count: { select: { savedBy: true, reviews: true } },
    },
  });
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const college = await getCollege(params.slug);
  if (!college) return { title: "College Not Found" };
  return {
    title: college.name,
    description: college.description ?? `Learn about ${college.name} — placements, fees, courses, and reviews.`,
  };
}

export async function generateStaticParams() {
  const colleges = await db.college.findMany({ select: { slug: true } });
  return colleges.map((c) => ({ slug: c.slug }));
}

export default async function CollegeDetailPage({ params }: PageProps) {
  const college = await getCollege(params.slug);
  if (!college) notFound();
  return <CollegeDetailClient college={college} />;
}
