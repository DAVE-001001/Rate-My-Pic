import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { finalizeCompetition } from "@/lib/competition";

export const runtime = "nodejs";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const session = await auth.api.getSession({ headers: await headers() });

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Please log in to vote." }, { status: 401 });
    }

    const { slug } = await params;
    const body = await request.json();
    const entryUserId = String(body.entryUserId || "");
    const score = Number(body.score);

    if (!Number.isInteger(score) || score < 1 || score > 10) {
      return NextResponse.json({ error: "Choose a score from 1 to 10." }, { status: 400 });
    }

    await finalizeCompetition(slug);

    const competition = await prisma.competition.findUnique({
      where: { slug },
      include: { entries: { select: { userId: true } } },
    });

    if (!competition || competition.status !== "active" || !competition.endsAt || competition.endsAt <= new Date()) {
      return NextResponse.json({ error: "Voting has ended." }, { status: 409 });
    }

    if (!competition.entries.some((entry) => entry.userId === entryUserId)) {
      return NextResponse.json({ error: "That participant is not in this competition." }, { status: 404 });
    }

    if (entryUserId === session.user.id) {
      return NextResponse.json({ error: "You cannot rate your own photo." }, { status: 403 });
    }

    await prisma.competitionRating.upsert({
      where: {
        competitionId_entryUserId_raterId: {
          competitionId: competition.id,
          entryUserId,
          raterId: session.user.id,
        },
      },
      create: {
        competitionId: competition.id,
        entryUserId,
        raterId: session.user.id,
        score,
      },
      update: { score, updatedAt: new Date() },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("COMPETITION VOTE ERROR:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not submit your vote." },
      { status: 500 }
    );
  }
}
