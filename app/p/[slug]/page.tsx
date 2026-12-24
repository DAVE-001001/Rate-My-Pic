import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import RatePhoto from "./rate";

type Props = {
  params: Promise<{ slug: string }>;
};

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error("Missing Supabase production environment variables.");
  }

  return createSupabaseClient(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

async function getPhoto(slug: string) {
  try {
    const sb = getAdminClient();

    // Fetch the photo without joining profiles.
    const { data: photo, error } = await sb
      .from("photos")
      .select("id,image_url,caption,slug,user_id")
      .eq("slug", slug)
      .maybeSingle();

    if (error) {
      console.error("PUBLIC PHOTO LOOKUP ERROR:", error.message);
      return null;
    }

    if (!photo) {
      console.error("PHOTO SLUG NOT FOUND:", slug);
      return null;
    }

    // Fetch the owner's profile separately.
    const { data: profile, error: profileError } = await sb
      .from("profiles")
      .select("display_name,username")
      .eq("id", photo.user_id)
      .maybeSingle();

    if (profileError) {
      console.error("PHOTO OWNER PROFILE ERROR:", profileError.message);
    }

    return {
      ...photo,
      profiles: profile,
    };
  } catch (error) {
    console.error("PHOTO PAGE ERROR:", error);
    return null;
  }
}

async function getRatingSummary(photoId: string) {
  try {
    const sb = getAdminClient();

    const { data, error } = await sb.rpc("get_photo_rating_summary", {
      photo_uuid: photoId,
    });

    if (error) {
      console.error("PHOTO RATING SUMMARY ERROR:", error.message);
      return { count: 0, average: 0 };
    }

    return {
      count: Number(data?.[0]?.rating_count || 0),
      average: Number(data?.[0]?.average_score || 0),
    };
  } catch (error) {
    console.error("RATING SUMMARY ERROR:", error);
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
  const owner = photo.profiles?.display_name || "A member";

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
          url: photo.image_url,
          alt: `${owner}'s photo on Rate My Pic`,
        },
      ],
      type: "website" as const,
    },
    twitter: {
      card: "summary_large_image" as const,
      title: `${owner}'s Photo Rating | Rate My Pic`,
      description,
      images: [photo.image_url],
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

  const sessionClient = await createClient();
  const {
    data: { user },
  } = await sessionClient.auth.getUser();

  const owner = photo.profiles?.display_name || "A member";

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
