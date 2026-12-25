import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const session = await auth.api.getSession({ headers: await headers() });

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Please log in first." }, { status: 401 });
    }

    const { slug } = await params;
    const { photoId } = await request.json();

    const competition = await prisma.competition.findUnique({ where: { slug } });

    if (!competition || competition.status !== "pending") {
      return NextResponse.json({ error: "This invitation is no longer available." }, { status: 409 });
    }

    if (competition.opponentId !== session.user.id) {
      return NextResponse.json({ error: "Only the invited member can accept." }, { status: 403 });
    }

    const photo = await prisma.photo.findFirst({
      where: {
        id: String(photoId),
        userId: session.user.id,
        moderationStatus: "approved",
      },
      select: { id: true },
    });

    if (!photo) {
      return NextResponse.json({ error: "Choose a valid photo from your gallery." }, { status: 400 });
    }

    const now = new Date();
    const endsAt = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    await prisma.$transaction(async (tx) => {
      const updated = await tx.competition.updateMany({
        where: { id: competition.id, status: "pending" },
        data: { status: "active", startsAt: now, endsAt },
      });

      if (updated.count !== 1) {
        throw new Error("This invitation has already been accepted.");
      }

      await tx.competitionEntry.create({
        data: {
          competitionId: competition.id,
          userId: session.user.id,
          photoId: photo.id,
        },
      });
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("ACCEPT COMPETITION ERROR:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not accept this invitation." },
      { status: 400 }
    );
  }
}
