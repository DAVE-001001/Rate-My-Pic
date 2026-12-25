import Link from "next/link";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import NewCompetitionForm from "./form";

export default async function NewCompetitionPage() {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session?.user?.id) redirect("/login");

  const photos = await prisma.photo.findMany({
    where: {
      userId: session.user.id,
      moderationStatus: "approved",
    },
    select: { id: true, imageUrl: true, caption: true },
    orderBy: { createdAt: "desc" },
  });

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

        <section className="section">
          <span className="eyebrow">1 VS 1 CHALLENGE</span>
          <h1>Create a photo competition</h1>
          <p className="muted">
            Invite a member to compete. Voting lasts 24 hours after they accept
            your invitation.
          </p>
          <NewCompetitionForm
            photos={photos.map((photo) => ({
              id: photo.id,
              image_url: photo.imageUrl,
              caption: photo.caption,
            }))}
          />
        </section>
      </div>
    </main>
  );
}
