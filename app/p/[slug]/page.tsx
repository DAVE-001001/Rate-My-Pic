
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import RatePhoto from "./rate";

type Props = {
  params: Promise<{ slug: string }>;
};

async function getPhoto(slug: string) {
  const sb = await createClient();

  const { data: photo } = await sb
    .from("photos")
    .select("id,image_url,caption,slug,user_id,profiles(display_name,username)")
    .eq("slug", slug)
    .single();

  return photo;
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const photo = await getPhoto(slug);

  if (!photo) {
    return { title: "Photo not found | Rate My Pic" };
  }

  const sb = await createClient();
  const { data: summary } = await sb.rpc("get_photo_rating_summary", {
    photo_uuid: photo.id,
  });

  const count = Number(summary?.[0]?.rating_count || 0);
  const average = Number(summary?.[0]?.average_score || 0);
  const owner = (photo.profiles as any)?.display_name || "A member";

  const description = count
    ? `${owner}'s photo has an average rating of ${average.toFixed(1)}/10 from ${count} ${count === 1 ? "person" : "people"}. See the results and rate it!`
    : `${owner} shared a photo on Rate My Pic. Be the first to rate it!`;

  return {
    title: `${owner}'s Photo Rating | Rate My Pic`,
    description,
    openGraph: {
      title: `${owner}'s Photo Rating`,
      description,
      images: [{ url: photo.image_url }],
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: `${owner}'s Photo Rating`,
      description,
      images: [photo.image_url],
    },
  };
}

export default async function PhotoPage({ params }: Props) {
  const { slug } = await params;
  const sb = await createClient();

  const { data: photo } = await sb
    .from("photos")
    .select("id,image_url,caption,slug,user_id,profiles(display_name,username)")
    .eq("slug", slug)
    .single();

  if (!photo) {
    return (
      <main className="shell">
        <div className="panel">
          <h1>Picture not found</h1>
          <Link href="/">Go home</Link>
        </div>
      </main>
    );
  }

  const { data: summary } = await sb.rpc("get_photo_rating_summary", {
    photo_uuid: photo.id,
  });

  const count = Number(summary?.[0]?.rating_count || 0);
  const average = Number(summary?.[0]?.average_score || 0);

  const {
    data: { user },
  } = await sb.auth.getUser();

  const owner = (photo.profiles as any)?.display_name || "A member";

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
            src={photo.image_url}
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
            ownerId={photo.user_id}
            signedIn={!!user}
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
