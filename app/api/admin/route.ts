import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

async function authorize() {
  const authClient = await createClient();
  const { data: { user } } = await authClient.auth.getUser();

  if (!user) {
    return { error: "Please log in.", status: 401 as const };
  }

  const admin = createAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("role, account_status")
    .eq("id", user.id)
    .maybeSingle();

  if (
    profile?.role !== "admin" ||
    profile.account_status !== "active"
  ) {
    return { error: "Administrator access required.", status: 403 as const };
  }

  return { user, admin };
}

async function logAction(
  admin: ReturnType<typeof createAdminClient>,
  adminId: string,
  action: string,
  targetType?: string,
  targetId?: string,
  details: Record<string, unknown> = {}
) {
  await admin.from("admin_logs").insert({
    admin_id: adminId,
    action,
    target_type: targetType ?? null,
    target_id: targetId ?? null,
    details,
  });
}

export async function GET() {
  try {
    const auth = await authorize();

    if ("error" in auth) {
      return NextResponse.json(
        { error: auth.error },
        { status: auth.status }
      );
    }

    const db = auth.admin;

    const [
      profilesResult,
      photosResult,
      ratingsResult,
      competitionsResult,
      reportsResult,
      settingsResult,
      logsResult,
      userCount,
      regularCount,
      adminCount,
      photoCount,
      ratingCount,
      competitionCount,
      reportCount,
    ] = await Promise.all([
      db.from("profiles").select("*").order("created_at", { ascending: false }).limit(200),
      db.from("photos").select("*").order("created_at", { ascending: false }).limit(200),
      db.from("ratings").select("*").order("created_at", { ascending: false }).limit(200),
      db.from("competitions").select("*").order("created_at", { ascending: false }).limit(200),
      db.from("reports").select("*").order("created_at", { ascending: false }).limit(200),
      db.from("platform_settings").select("*").order("id"),
      db.from("admin_logs").select("*").order("created_at", { ascending: false }).limit(100),
      db.from("profiles").select("*", { count: "exact", head: true }),
      db.from("profiles").select("*", { count: "exact", head: true }).eq("role", "user"),
      db.from("profiles").select("*", { count: "exact", head: true }).eq("role", "admin"),
      db.from("photos").select("*", { count: "exact", head: true }),
      db.from("ratings").select("*", { count: "exact", head: true }),
      db.from("competitions").select("*", { count: "exact", head: true }),
      db.from("reports").select("*", { count: "exact", head: true }),
    ]);

    const { data: authUsers } = await db.auth.admin.listUsers({
      page: 1,
      perPage: 1000,
    });

    const emailMap = new Map(
      (authUsers?.users ?? []).map((u) => [u.id, u.email ?? ""])
    );

    const profiles = (profilesResult.data ?? []).map((p) => ({
      ...p,
      email: emailMap.get(p.id) ?? "",
    }));

    const profileMap = new Map(
      profiles.map((p) => [p.id, p.display_name || p.username || "Member"])
    );

    const photos = (photosResult.data ?? []).map((p) => ({
      ...p,
      owner_name: profileMap.get(p.user_id) ?? "Unknown",
    }));

    const ratings = (ratingsResult.data ?? []).map((r) => ({
      ...r,
      rater_name: profileMap.get(r.rater_id) ?? "Unknown",
    }));

    const reports = (reportsResult.data ?? []).map((r) => ({
      ...r,
      reporter_name: r.reporter_id
        ? profileMap.get(r.reporter_id) ?? "Unknown"
        : "Deleted account",
    }));

    return NextResponse.json({
      stats: {
        accounts: userCount.count ?? 0,
        users: regularCount.count ?? 0,
        admins: adminCount.count ?? 0,
        photos: photoCount.count ?? 0,
        ratings: ratingCount.count ?? 0,
        competitions: competitionCount.count ?? 0,
        reports: reportCount.count ?? 0,
      },
      profiles,
      photos,
      ratings,
      competitions: competitionsResult.data ?? [],
      reports,
      settings: settingsResult.data ?? [],
      logs: logsResult.data ?? [],
      errors: {
        profiles: profilesResult.error?.message,
        photos: photosResult.error?.message,
        ratings: ratingsResult.error?.message,
        competitions: competitionsResult.error?.message,
        reports: reportsResult.error?.message,
        settings: settingsResult.error?.message,
        logs: logsResult.error?.message,
      },
    });
  } catch (error) {
    console.error("ADMIN GET ERROR:", error);
    return NextResponse.json(
      { error: "Could not load administrator data." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await authorize();

    if ("error" in auth) {
      return NextResponse.json(
        { error: auth.error },
        { status: auth.status }
      );
    }

    const body = await request.json();

    if (body.action !== "create_admin") {
      return NextResponse.json({ error: "Unknown action." }, { status: 400 });
    }

    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const displayName = String(body.display_name ?? "").trim();

    if (!email || !password || !displayName) {
      return NextResponse.json(
        { error: "Name, email and password are required." },
        { status: 400 }
      );
    }

    if (password.length < 12) {
      return NextResponse.json(
        { error: "Use a unique password with at least 12 characters." },
        { status: 400 }
      );
    }

    const { data: created, error: createError } =
      await auth.admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { display_name: displayName },
      });

    if (createError || !created.user) {
      return NextResponse.json(
        { error: createError?.message ?? "Could not create admin." },
        { status: 400 }
      );
    }

    const username =
      email.split("@")[0].replace(/[^a-zA-Z0-9_]/g, "").slice(0, 25) +
      "_" + created.user.id.slice(0, 5);

    const { error: profileError } = await auth.admin
      .from("profiles")
      .insert({
        id: created.user.id,
        display_name: displayName,
        username,
        role: "admin",
        account_status: "active",
      });

    if (profileError) {
      await auth.admin.auth.admin.deleteUser(created.user.id);
      return NextResponse.json(
        { error: profileError.message },
        { status: 400 }
      );
    }

    await logAction(
      auth.admin,
      auth.user.id,
      "Created administrator",
      "profile",
      created.user.id,
      { email }
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("ADMIN POST ERROR:", error);
    return NextResponse.json(
      { error: "Could not complete administrator creation." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await authorize();

    if ("error" in auth) {
      return NextResponse.json(
        { error: auth.error },
        { status: auth.status }
      );
    }

    const db = auth.admin;
    const body = await request.json();
    const action = String(body.action ?? "");

    if (action === "user_status") {
      const userId = String(body.user_id ?? "");
      const status = String(body.status ?? "");
      const reason = String(body.reason ?? "");

      if (!userId || !["active", "suspended", "banned"].includes(status)) {
        return NextResponse.json({ error: "Invalid account status." }, { status: 400 });
      }

      if (userId === auth.user.id) {
        return NextResponse.json({ error: "You cannot change your own account status." }, { status: 400 });
      }

      const { data: target } = await db
        .from("profiles")
        .select("role")
        .eq("id", userId)
        .maybeSingle();

      if (!target) {
        return NextResponse.json({ error: "Account not found." }, { status: 404 });
      }

      if (target.role === "admin") {
        return NextResponse.json({ error: "Use administrator management for admin accounts." }, { status: 400 });
      }

      const { error } = await db.from("profiles").update({
        account_status: status,
        status_reason: reason || null,
        status_updated_at: new Date().toISOString(),
      }).eq("id", userId);

      if (error) throw error;

      await logAction(db, auth.user.id, `Changed account status to ${status}`, "profile", userId, { reason });
    } else if (action === "photo_status") {
      const photoId = String(body.photo_id ?? "");
      const status = String(body.status ?? "");
      const reason = String(body.reason ?? "");

      if (!photoId || !["pending", "approved", "rejected", "removed"].includes(status)) {
        return NextResponse.json({ error: "Invalid photo moderation status." }, { status: 400 });
      }

      const { error } = await db.from("photos").update({
        moderation_status: status,
        moderation_reason: reason || null,
      }).eq("id", photoId);

      if (error) throw error;

      await logAction(db, auth.user.id, `Photo marked ${status}`, "photo", photoId, { reason });
    } else if (action === "report_update") {
      const reportId = String(body.report_id ?? "");
      const status = String(body.status ?? "");
      const notes = String(body.notes ?? "");

      if (!reportId || !["open", "reviewing", "resolved", "dismissed"].includes(status)) {
        return NextResponse.json({ error: "Invalid report status." }, { status: 400 });
      }

      const { error } = await db.from("reports").update({
        status,
        admin_notes: notes || null,
        reviewed_by: auth.user.id,
        updated_at: new Date().toISOString(),
      }).eq("id", reportId);

      if (error) throw error;

      await logAction(db, auth.user.id, `Report marked ${status}`, "report", reportId);
    } else if (action === "setting_update") {
      const id = String(body.id ?? "");
      const value = body.value;

      if (!["platform", "moderation", "competitions"].includes(id)) {
        return NextResponse.json({ error: "Unknown setting." }, { status: 400 });
      }

      if (!value || typeof value !== "object" || Array.isArray(value)) {
        return NextResponse.json({ error: "Invalid settings value." }, { status: 400 });
      }

      const { error } = await db.from("platform_settings").upsert({
        id,
        value,
        updated_by: auth.user.id,
        updated_at: new Date().toISOString(),
      });

      if (error) throw error;

      await logAction(db, auth.user.id, "Updated platform settings", "setting", id);
    } else if (action === "admin_role") {
      const userId = String(body.user_id ?? "");
      const role = String(body.role ?? "");

      if (!userId || !["user", "admin"].includes(role)) {
        return NextResponse.json({ error: "Invalid administrator role." }, { status: 400 });
      }

      if (userId === auth.user.id) {
        return NextResponse.json({ error: "You cannot change your own administrator role." }, { status: 400 });
      }

      const { data: target } = await db
        .from("profiles")
        .select("role")
        .eq("id", userId)
        .maybeSingle();

      if (!target) {
        return NextResponse.json({ error: "Account not found." }, { status: 404 });
      }

      if (target.role === "admin" && role === "user") {
        const { count } = await db
          .from("profiles")
          .select("*", { count: "exact", head: true })
          .eq("role", "admin")
          .eq("account_status", "active");

        if ((count ?? 0) <= 1) {
          return NextResponse.json({ error: "You cannot remove the last active administrator." }, { status: 400 });
        }
      }

      const { error } = await db.from("profiles").update({ role }).eq("id", userId);
      if (error) throw error;

      await logAction(db, auth.user.id, `Changed role to ${role}`, "profile", userId);
    } else {
      return NextResponse.json({ error: "Unknown admin action." }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("ADMIN PATCH ERROR:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Administrator action failed." },
      { status: 500 }
    );
  }
}
