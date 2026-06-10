// src/app/api/colleges/route.ts
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { collegeSearchSchema } from "@/lib/validators";
import type { Prisma } from "@prisma/client";

export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const params = Object.fromEntries(searchParams.entries());

    const parsed = collegeSearchSchema.safeParse(params);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid query parameters", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { query, category, type, state, minRating, maxFees, sortBy, sortOrder, page, limit } =
      parsed.data;

    const where: Prisma.CollegeWhereInput = {};

    // Full-text search on name, city, state
    if (query && query.trim().length > 0) {
      const q = query.trim();
      where.OR = [
        { name: { contains: q, mode: "insensitive" } },
        { shortName: { contains: q, mode: "insensitive" } },
        { city: { contains: q, mode: "insensitive" } },
        { state: { contains: q, mode: "insensitive" } },
        { affiliation: { contains: q, mode: "insensitive" } },
      ];
    }

    if (category) {
      where.category = category as Prisma.EnumCollegeCategoryFilter["equals"];
    }

    if (type) {
      where.type = type as Prisma.EnumCollegeTypeFilter["equals"];
    }

    if (state) {
      where.state = { equals: state, mode: "insensitive" };
    }

    if (minRating != null) {
      where.overallRating = { gte: minRating };
    }

    if (maxFees != null) {
      where.totalFees = { lte: maxFees };
    }

    const orderBy: Prisma.CollegeOrderByWithRelationInput = {};
    if (sortBy === "ranking") {
      orderBy.ranking = sortOrder === "desc" ? "desc" : "asc";
    } else if (sortBy === "overallRating") {
      orderBy.overallRating = sortOrder === "asc" ? "asc" : "desc";
    } else if (sortBy === "avgPackage") {
      orderBy.avgPackage = sortOrder === "asc" ? "asc" : "desc";
    } else if (sortBy === "totalFees") {
      orderBy.totalFees = sortOrder === "asc" ? "asc" : "desc";
    } else if (sortBy === "name") {
      orderBy.name = sortOrder === "desc" ? "desc" : "asc";
    } else {
      orderBy.ranking = "asc";
    }

    const skip = (page - 1) * limit;

    const [colleges, total] = await Promise.all([
      db.college.findMany({
        where,
        orderBy,
        skip,
        take: limit,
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
      }),
      db.college.count({ where }),
    ]);

    return NextResponse.json(
      {
        data: colleges,
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
        },
      }
    );
  } catch (error) {
    console.error("[COLLEGES_LIST]", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
