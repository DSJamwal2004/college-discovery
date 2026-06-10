// src/app/api/compare/route.ts
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { savedComparisonSchema } from "@/lib/validators";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const ids = searchParams.getAll("id");

    if (!ids.length || ids.length < 2 || ids.length > 3) {
      return NextResponse.json(
        { error: "Provide 2 or 3 college IDs" },
        { status: 400 }
      );
    }

    const colleges = await db.college.findMany({
      where: { id: { in: ids } },
      include: {
        courses: { orderBy: { name: "asc" } },
        placementStats: { orderBy: { year: "desc" }, take: 1 },
        facilities: { orderBy: { name: "asc" } },
      },
    });

    if (colleges.length !== ids.length) {
      return NextResponse.json(
        { error: "One or more colleges not found" },
        { status: 404 }
      );
    }

    // Return in requested order
    const ordered = ids.map((id) => colleges.find((c) => c.id === id)!);

    return NextResponse.json(ordered);
  } catch (error) {
    console.error("[COMPARE_GET]", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = savedComparisonSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const comparison = await db.savedComparison.create({
      data: {
        userId: session.user.id,
        ...parsed.data,
      },
    });

    return NextResponse.json(comparison, { status: 201 });
  } catch (error) {
    console.error("[COMPARE_SAVE]", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
