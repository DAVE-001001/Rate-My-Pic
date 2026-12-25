import { prisma } from "@/lib/prisma";

export async function finalizeCompetition(slug: string) {
  const competition = await prisma.competition.findUnique({
    where: { slug },
    include: {
      entries: {
        include: { ratings: true },
      },
    },
  });

  if (
    !competition ||
    competition.status !== "active" ||
    !competition.endsAt ||
    competition.endsAt.getTime() > Date.now()
  ) {
    return competition;
  }

  const stats = competition.entries.map((entry) => {
    const count = entry.ratings.length;
    const total = entry.ratings.reduce((sum, rating) => sum + rating.score, 0);

    return {
      userId: entry.userId,
      count,
      average: count ? total / count : 0,
    };
  });

  let status = "draw";
  let winnerId: string | null = null;

  if (stats.length === 2) {
    const [first, second] = stats;

    if (first.count === 0 && second.count > 0) {
      status = "completed";
      winnerId = second.userId;
    } else if (second.count === 0 && first.count > 0) {
      status = "completed";
      winnerId = first.userId;
    } else if (first.count > 0 && second.count > 0) {
      if (first.average > second.average) {
        status = "completed";
        winnerId = first.userId;
      } else if (second.average > first.average) {
        status = "completed";
        winnerId = second.userId;
      }
    }
  }

  await prisma.competition.updateMany({
    where: {
      id: competition.id,
      status: "active",
      endsAt: { lte: new Date() },
    },
    data: { status, winnerId },
  });

  return prisma.competition.findUnique({
    where: { id: competition.id },
    include: {
      entries: {
        include: { ratings: true },
      },
    },
  });
}
