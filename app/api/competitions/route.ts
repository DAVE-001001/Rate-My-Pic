import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { randomUUID } from "crypto";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const session = await auth.api.getSession({ headers: await headers() });

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Please log in first." }, { status: 401 });
    }

    const body = await request.json();
    const username = String(body.username || "").trim().replace(/^@/, "").toLowerCase();
    const photoId = String(body.photoId || "");

    if (!username || !photoId) {
      return NextResponse.json({ error: "Opponent and photo are required." }, { status: 400 });
    }

    const [opponent, photo] = await Promise.all([
      prisma.user.findFirst({
        where: { username: { equals: username, mode: "insensitive" } },
        select: { id: true, accountStatus: true },
      }),
      prisma.photo.findFirst({
        where: {
          id: photoId,
          userId: session.user.id,
          moderationStatus: "approved",
        },
        select: { id: true },
      }),
    ]);

    if (!opponent || opponent.accountStatus !== "active") {
      return NextResponse.json({ error: "That username was not found or is unavailable." }, { status: 404 });
    }

    if (opponent.id === session.user.id) {
      return NextResponse.json({ error: "You cannot challenge yourself." }, { status: 400 });
    }

    if (!photo) {
      return NextResponse.json({ error: "Choose a valid photo from your gallery." }, { status: 400 });
    }

    const slug = randomUUID().replaceAll("-", "").slice(0, 12);

    const competition = await prisma.competition.create({
      data: {
        slug,
        creatorId: session.user.id,
        opponentId: opponent.id,
        status: "pending",
        entries: {
          create: {
            userId: session.user.id,
            photoId: photo.id,
          },
        },
      },
      select: { slug: true },
    });

    return NextResponse.json({ slug: competition.slug });
  } catch (error) {
    console.error("CREATE COMPETITION ERROR:", error);
    return NextResponse.json({ error: "Could not create the competition." }, { status: 500 });
  }
}
