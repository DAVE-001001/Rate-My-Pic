import Link from "next/link";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import DashboardClient from "./ui";

export default async function Dashboard() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user) {
    return (
      <main className="shell">
        <div className="panel">
          <h1>Log in first</h1>
          <p className="muted">
            Your dashboard is available after signing in.
          </p>
          <Link className="btn btn-primary" href="/login">
            Log in
          </Link>
        </div>
      </main>
    );
  }

  const userId = session.user.id;

  const profile = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!profile || profile.accountStatus !== "active") {
    return (
      <main className="shell">
        <div className="panel">
          <h1>Account unavailable</h1>
          <p className="muted">
            Your account is not currently active. Please contact the
            administrator.
          </p>
        </div>
      </main>
    );
  }

  const photoRows = await prisma.photo.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    include: {
      ratings: {
        orderBy: { createdAt: "desc" },
        include: {
          rater: {
            select: {
              id: true,
              displayName: true,
              username: true,
            },
          },
        },
      },
    },
  });

  // Keep the existing dashboard component's data format.
  const photos = photoRows.map((photo) => ({
    id: photo.id,
    user_id: photo.userId,
    image_url: photo.imageUrl,
    caption: photo.caption,
    slug: photo.slug,
    created_at: photo.createdAt.toISOString(),
    moderation_status: photo.moderationStatus,
    ratings: photo.ratings.map((rating) => ({
      id: rating.id,
      photo_id: rating.photoId,
      rater_id: rating.raterId,
      score: rating.score,
      created_at: rating.createdAt.toISOString(),
      rater: rating.rater
        ? {
            id: rating.rater.id,
            display_name: rating.rater.displayName,
            username: rating.rater.username,
          }
        : null,
    })),
  }));

  const dashboardProfile = {
    id: profile.id,
    display_name: profile.displayName,
    username: profile.username,
    role: profile.role,
    account_status: profile.accountStatus,
  };

  return (
    <DashboardClient
      profile={dashboardProfile}
      photos={photos}
      email={session.user.email || ""}
    />
  );
}
