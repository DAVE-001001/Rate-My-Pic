import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const session = await auth.api.getSession({
      headers: await headers(),
    });

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Please sign in first." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const displayName = String(body.displayName || "").trim();
    const username = String(body.username || "").trim().toLowerCase();

    if (displayName.length < 2 || displayName.length > 60) {
      return NextResponse.json(
        { error: "Name must be between 2 and 60 characters." },
        { status: 400 }
      );
    }

    if (!/^[a-z0-9-]{3,45}$/.test(username)) {
      return NextResponse.json(
        { error: "Invalid username." },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findFirst({
      where: {
        username,
        NOT: { id: session.user.id },
      },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json(
        { error: "That username is already taken." },
        { status: 409 }
      );
    }

    const profile = await prisma.user.update({
      where: { id: session.user.id },
      data: { displayName, username },
      select: {
        id: true,
        displayName: true,
        username: true,
        role: true,
      },
    });

    return NextResponse.json({ profile });
  } catch (error) {
    console.error("PROFILE UPDATE ERROR:", error);
    return NextResponse.json(
      { error: "Unable to update your profile." },
      { status: 500 }
    );
  }
}
