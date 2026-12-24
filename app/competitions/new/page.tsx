import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import NewCompetitionForm from "./form";

export default async function NewCompetitionPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: photos, error } = await supabase
    .from("photos")
    .select("id,image_url,caption")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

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

          {error && (
            <div className="notice">
              Could not load your existing gallery: {error.message}
              <br />
              You can still try uploading a new competition photo.
            </div>
          )}

          <NewCompetitionForm photos={photos || []} />
        </section>
      </div>
    </main>
  );
}
