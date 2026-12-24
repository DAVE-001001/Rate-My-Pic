import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import AdminPanel from "./panel";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile } = await sb
    .from("profiles")
    .select("role, account_status, display_name")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.role !== "admin" || profile.account_status !== "active") {
    return (
      <main className="shell">
        <div className="panel">
          <h1>Access denied</h1>
          <p className="muted">This account does not have active administrator permissions.</p>
          <Link className="btn btn-primary" href="/dashboard">Back to dashboard</Link>
        </div>
      </main>
    );
  }

  return <AdminPanel adminName={profile.display_name || user.email || "Administrator"} />;
}
