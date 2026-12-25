import Link from "next/link";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { finalizeCompetition } from "@/lib/competition";
import CompetitionClient from "./competition-client";

export default async function CompetitionPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const session = await auth.api.getSession({ headers: await headers() });

  await finalizeCompetition(slug);

  const competition = await prisma.competition.findUnique({
    where: { slug },
    include: {
      entries: {
        include: {
          photo: { select: { id: true, imageUrl: true, caption: true } },
          user: { select: { id: true, displayName: true, username: true } },
          ratings: { select: { score: true } },
        },
      },
    },
  });

  if (!competition) notFound();

  const entries = competition.entries.map((entry) => ({
    user_id: entry.userId,
    photo: entry.photo
      ? {
          id: entry.photo.id,
          image_url: entry.photo.imageUrl,
          caption: entry.photo.caption,
        }
      : null,
    profile: {
      display_name: entry.user.displayName,
      username: entry.user.username,
    },
  }));

  const results = {
    entries: competition.entries.map((entry) => {
      const count = entry.ratings.length;
      const total = entry.ratings.reduce((sum, rating) => sum + rating.score, 0);
      return {
        user_id: entry.userId,
        average_score: count ? total / count : 0,
        rating_count: count,
      };
    }),
  };

  let myPhotos: { id: string; image_url: string; caption: string | null }[] = [];

  if (
    session?.user?.id &&
    competition.status === "pending" &&
    session.user.id === competition.opponentId
  ) {
    const photos = await prisma.photo.findMany({
      where: {
        userId: session.user.id,
        moderationStatus: "approved",
      },
      select: { id: true, imageUrl: true, caption: true },
      orderBy: { createdAt: "desc" },
    });

    myPhotos = photos.map((photo) => ({
      id: photo.id,
      image_url: photo.imageUrl,
      caption: photo.caption,
    }));
  }

  const competitionData = {
    id: competition.id,
    slug: competition.slug,
    creator_id: competition.creatorId,
    opponent_id: competition.opponentId,
    status: competition.status,
    starts_at: competition.startsAt?.toISOString() || null,
    ends_at: competition.endsAt?.toISOString() || null,
    winner_id: competition.winnerId,
  };

  return (
    <main className="shell">
      <div className="container">
        <nav className="nav">
          <Link className="logo" href="/dashboard">
            RATE<span>MY</span>PIC.
          </Link>
          <Link className="btn btn-soft" href="/dashboard">
            Dashboard
          </Link>
        </nav>

        <CompetitionClient
          competition={competitionData}
          entries={entries}
          results={results}
          currentUserId={session?.user?.id || null}
          myPhotos={myPhotos}
        />
      </div>
    </main>
  );
}
