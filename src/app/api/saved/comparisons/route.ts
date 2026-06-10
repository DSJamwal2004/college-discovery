// src/app/api/saved/comparisons/route.ts
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const comparisons = await db.savedComparison.findMany({
      where: { userId: session.user.id },
      include: {
        collegeA: { select: { id: true, name: true, slug: true, city: true, state: true } },
        collegeB: { select: { id: true, name: true, slug: true, city: true, state: true } },
        collegeC: { select: { id: true, name: true, slug: true, city: true, state: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(comparisons);
  } catch (error) {
    console.error("[SAVED_COMPARISONS]", error);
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
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "id is required" }, { status: 400 });
    }

    await db.savedComparison.deleteMany({
      where: { id, userId: session.user.id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[SAVED_COMPARISONS_DELETE]", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
