// src/app/api/saved/route.ts
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { savedCollegeSchema } from "@/lib/validators";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const saved = await db.savedCollege.findMany({
      where: { userId: session.user.id },
      include: {
        college: {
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
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(saved.map((s) => s.college));
  } catch (error) {
    console.error("[SAVED_LIST]", error);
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
    const parsed = savedCollegeSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const saved = await db.savedCollege.create({
      data: {
        userId: session.user.id,
        collegeId: parsed.data.collegeId,
      },
    });

    return NextResponse.json(saved, { status: 201 });
  } catch (error: unknown) {
    // Unique constraint = already saved
    if ((error as { code?: string })?.code === "P2002") {
      return NextResponse.json({ error: "Already saved" }, { status: 409 });
    }
    console.error("[SAVED_ADD]", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const collegeId = searchParams.get("collegeId");

    if (!collegeId) {
      return NextResponse.json({ error: "collegeId is required" }, { status: 400 });
    }

    await db.savedCollege.deleteMany({
      where: {
        userId: session.user.id,
        collegeId,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[SAVED_DELETE]", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
