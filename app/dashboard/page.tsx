
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import DashboardClient from "./ui";

export default async function Dashboard() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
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

  // Get the user's profile.
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    console.error("PROFILE FETCH ERROR:", profileError);
  }

  // Fetch photos independently of ratings.
  const { data: photoRows, error: photosError } = await supabase
    .from("photos")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (photosError) {
    console.error("PHOTOS FETCH ERROR:", photosError);
  }

  const photoList = photoRows || [];
  const photoIds = photoList.map((photo) => photo.id);

  // Fetch ratings separately so a missing relationship
  // cannot prevent photos from appearing.
  let ratingRows: any[] = [];

  if (photoIds.length > 0) {
    const { data, error: ratingsError } = await supabase
      .from("ratings")
      .select("*")
      .in("photo_id", photoIds);

    if (ratingsError) {
      console.error("RATINGS FETCH ERROR:", ratingsError);
    } else {
      ratingRows = data || [];
    }
  }

  // Fetch voter profiles separately.
  const raterIds = [
    ...new Set(
      ratingRows.map((rating) => rating.rater_id)
    ),
  ];

  let raterProfiles: any[] = [];

  if (raterIds.length > 0) {
    const { data, error: ratersError } = await supabase
      .from("profiles")
      .select("id, display_name, username")
      .in("id", raterIds);

    if (ratersError) {
      console.error("RATER PROFILES FETCH ERROR:", ratersError);
    } else {
      raterProfiles = data || [];
    }
  }

  // Combine photos, ratings and voter profiles.
  const photos = photoList.map((photo) => ({
    ...photo,
    ratings: ratingRows
      .filter((rating) => rating.photo_id === photo.id)
      .map((rating) => ({
        ...rating,
        rater:
          raterProfiles.find(
            (profile) => profile.id === rating.rater_id
          ) || null,
      })),
  }));

  return (
    <DashboardClient
      profile={profile}
      photos={photos}
      email={user.email || ""}
    />
  );
}
