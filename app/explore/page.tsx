import Link from "next/link";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function Explore() {
  const photos = await prisma.photo.findMany({
    where: {
      moderationStatus: "approved",
    },
    include: {
      user: {
        select: {
          displayName: true,
          username: true,
        },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
    take: 30,
  });

  return (
    <main className="shell">
      <div className="container">
        <nav className="nav">
          <Link className="logo" href="/">
            RATE<span>MY</span>PIC.
          </Link>
          <Link className="btn btn-primary" href="/signup">
            Join now
          </Link>
        </nav>

        <section className="section">
          <h1 style={{ fontSize: 40 }}>Explore pictures</h1>
          <p className="muted">
            Discover pictures shared by the community.
          </p>

          <div className="grid2" style={{ marginTop: 20 }}>
            {photos.map((photo) => (
              <Link
                className="card"
                href={`/p/${photo.slug}`}
                key={photo.id}
              >
                <img
                  className="photo"
                  src={photo.imageUrl}
                  alt="Community photo"
                />
                <h3>
                  {photo.user.displayName ||
                    photo.user.username ||
                    "Member"}
                </h3>
                <p className="muted">
                  {photo.caption || "View and rate this picture"}
                </p>
                <span className="pill">View picture ↗</span>
              </Link>
            ))}
          </div>

          {photos.length === 0 && (
            <p className="muted" style={{ marginTop: 24 }}>
              No approved pictures have been shared yet.
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
