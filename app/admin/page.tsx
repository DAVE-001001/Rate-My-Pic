import Link from "next/link";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import AdminPanel from "./panel";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    redirect("/login");
  }

  const profile = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      role: true,
      accountStatus: true,
      displayName: true,
      email: true,
    },
  });

  if (
    profile?.role !== "super_admin" ||
    profile.email?.toLowerCase() !== "davekalaplee@gmail.com" ||
    profile.accountStatus !== "active"
  ) {
    return (
      <main className="shell">
        <div className="panel">
          <h1>Access denied</h1>
          <p className="muted">
            This account does not have active super administrator permissions.
          </p>
          <Link className="btn btn-primary" href="/dashboard">
            Back to dashboard
          </Link>
        </div>
      </main>
    );
  }

  return <AdminPanel adminName={profile.email || "Administrator"} />;
}
