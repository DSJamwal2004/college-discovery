// src/app/api/colleges/[slug]/route.ts
import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(
  _request: Request,
  { params }: { params: { slug: string } }
) {
  try {
    const college = await db.college.findUnique({
      where: { slug: params.slug },
      include: {
        courses: {
          orderBy: [{ degree: "asc" }, { name: "asc" }],
        },
        placementStats: {
          orderBy: { year: "desc" },
          take: 3,
        },
        reviews: {
          orderBy: { createdAt: "desc" },
          take: 10,
          include: {
            user: {
              select: { id: true, name: true, image: true },
            },
          },
        },
        highlights: {
          orderBy: { order: "asc" },
        },
        facilities: {
          orderBy: { name: "asc" },
        },
        _count: {
          select: { savedBy: true, reviews: true },
        },
      },
    });

    if (!college) {
      return NextResponse.json({ error: "College not found" }, { status: 404 });
    }

    return NextResponse.json(college, {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      },
    });
  } catch (error) {
    console.error("[COLLEGE_DETAIL]", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
