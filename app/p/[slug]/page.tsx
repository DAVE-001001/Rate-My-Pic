import { headers } from "next/headers";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import RatePhoto from "./rate";

type Props = {
  params: Promise<{ slug: string }>;
};

async function getPhoto(slug: string) {
  try {
    return await prisma.photo.findUnique({
      where: { slug },
      include: {
        user: {
          select: {
            displayName: true,
            username: true,
          },
        },
      },
    });
  } catch (error) {
    console.error("PUBLIC PHOTO LOOKUP ERROR:", error);
    return null;
  }
}

async function getRatingSummary(photoId: string) {
  try {
    const summary = await prisma.rating.aggregate({
      where: { photoId },
      _count: { _all: true },
      _avg: { score: true },
    });

    return {
      count: summary._count._all,
      average: Number(summary._avg.score || 0),
    };
  } catch (error) {
    console.error("PHOTO RATING SUMMARY ERROR:", error);
    return { count: 0, average: 0 };
  }
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const photo = await getPhoto(slug);

  if (!photo) {
    return {
      title: "Photo unavailable | Rate My Pic",
      description: "This photo could not be found on Rate My Pic.",
      robots: { index: false, follow: false },
    };
  }

  const { count, average } = await getRatingSummary(photo.id);
  const owner = photo.user.displayName || "A member";

  const description = count
    ? `${owner}'s photo has an average rating of ${average.toFixed(1)}/10 from ${count} ${count === 1 ? "person" : "people"}. View and rate this photo on Rate My Pic.`
    : `${owner} shared a photo on Rate My Pic. Be the first to rate it!`;

  return {
    title: `${owner}'s Photo Rating | Rate My Pic`,
    description,
    openGraph: {
      title: `${owner}'s Photo Rating | Rate My Pic`,
      description,
      url: `https://rate-my-pic.vercel.app/p/${slug}`,
      siteName: "Rate My Pic",
      images: [
        {
          url: photo.imageUrl,
          alt: `${owner}'s photo on Rate My Pic`,
        },
      ],
      type: "website" as const,
    },
    twitter: {
      card: "summary_large_image" as const,
      title: `${owner}'s Photo Rating | Rate My Pic`,
      description,
      images: [photo.imageUrl],
    },
  };
}

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function PhotoPage({ params }: Props) {
  const { slug } = await params;
  const photo = await getPhoto(slug);

  if (!photo) {
    return (
      <main className="shell">
        <div className="container">
          <div className="panel">
            <h1>Picture unavailable</h1>
            <p className="muted">
              We could not load this picture. Please check the link or try again later.
            </p>
            <Link className="btn btn-primary" href="/">
              Go home
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const { count, average } = await getRatingSummary(photo.id);
  const session = await auth.api.getSession({ headers: await headers() });
  const owner = photo.user.displayName || "A member";

  return (
    <main className="shell">
      <div className="container">
        <nav className="nav">
          <Link className="logo" href="/">
            RATE<span>MY</span>PIC.
          </Link>
          <Link className="btn btn-soft" href="/signup">
            Join to rate
          </Link>
        </nav>

        <div className="panel" style={{ marginTop: 42 }}>
          <div className="pill">PHOTO RATING RESULTS</div>

          <h1 style={{ marginTop: 15 }}>
            {owner}'s picture
          </h1>

          {photo.caption && (
            <p className="muted">{photo.caption}</p>
          )}

          <img
            className="photo"
            src={photo.imageUrl}
            alt={`${owner}'s uploaded picture`}
          />

          <div style={{ textAlign: "center", padding: "20px 0" }}>
            <div className="score">
              {count ? average.toFixed(1) : "—"}
              <small style={{ fontSize: 16 }}> / 10</small>
            </div>

            <p className="muted">
              Rated by {count} {count === 1 ? "person" : "people"}
            </p>

            <p className="muted" style={{ fontSize: 13 }}>
              {count
                ? "This is the current average rating."
                : "Be the first person to rate this picture."}
            </p>
          </div>

          <RatePhoto
            photoId={photo.id}
            ownerId={photo.userId}
            signedIn={!!session?.user}
          />

          <p
            className="muted"
            style={{
              fontSize: 12,
              textAlign: "center",
              marginTop: 20,
            }}
          >
            Individual voter names and scores are only visible to the photo owner.
          </p>
        </div>
      </div>
    </main>
  );
}
