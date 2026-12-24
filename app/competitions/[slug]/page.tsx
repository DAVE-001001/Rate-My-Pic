
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import CompetitionClient from "./competition-client";

export default async function CompetitionPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: competition, error } = await supabase
    .from("competitions")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();

  if (error || !competition) notFound();

  // Calling the results function also finalizes an expired competition.
  const { data: results, error: resultsError } = await supabase.rpc(
    "get_competition_results",
    { p_slug: slug }
  );

  if (resultsError) {
    console.error("COMPETITION RESULTS ERROR:", resultsError);
  }

  const { data: entries, error: entriesError } = await supabase
    .from("competition_entries")
    .select("user_id,photo_id")
    .eq("competition_id", competition.id);

  if (entriesError) {
    console.error("COMPETITION ENTRIES ERROR:", entriesError);
  }

  const entryRows = entries || [];
  const photoIds = entryRows.map((entry) => entry.photo_id);
  const userIds = entryRows.map((entry) => entry.user_id);

  const [{ data: photos }, { data: profiles }] = await Promise.all([
    photoIds.length
      ? supabase
          .from("photos")
          .select("id,image_url,caption")
          .in("id", photoIds)
      : Promise.resolve({ data: [] as any[] }),
    userIds.length
      ? supabase
          .from("profiles")
          .select("id,display_name,username")
          .in("id", userIds)
      : Promise.resolve({ data: [] as any[] }),
  ]);

  const competitionEntries = entryRows.map((entry) => ({
    user_id: entry.user_id,
    photo: photos?.find((photo) => photo.id === entry.photo_id) || null,
    profile:
      profiles?.find((profile) => profile.id === entry.user_id) || null,
  }));

  let myPhotos: any[] = [];

  if (user && competition.status === "pending" && user.id === competition.opponent_id) {
    const { data } = await supabase
      .from("photos")
      .select("id,image_url,caption")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    myPhotos = data || [];
  }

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
          competition={competition}
          entries={competitionEntries}
          results={results}
          currentUserId={user?.id || null}
          myPhotos={myPhotos}
        />
      </div>
    </main>
  );
}

