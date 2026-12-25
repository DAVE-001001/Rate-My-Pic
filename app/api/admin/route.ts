import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth as betterAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function authorize() {
  const session = await betterAuth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    return { error: "Please log in.", status: 401 as const };
  }

  if (
    session.user.role !== "super_admin" ||
    session.user.email?.toLowerCase() !== "davekalaplee@gmail.com" ||
    session.user.accountStatus !== "active"
  ) {
    return {
      error: "Administrator access required.",
      status: 403 as const,
    };
  }

  return { user: session.user };
}

async function logAction(
  adminId: string,
  action: string,
  targetType?: string,
  targetId?: string,
  details: Record<string, unknown> = {}
) {
  await prisma.adminLog.create({
    data: {
      adminId,
      action,
      targetType: targetType ?? null,
      targetId: targetId ?? null,
      details: details as Prisma.InputJsonObject,
    },
  });
}

export async function GET() {
  try {
    const access = await authorize();

    if ("error" in access) {
      return NextResponse.json(
        { error: access.error },
        { status: access.status }
      );
    }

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
      prisma.user.findMany({
        orderBy: { createdAt: "desc" },
        take: 200,
      }),
      prisma.photo.findMany({
        include: { user: true },
        orderBy: { createdAt: "desc" },
        take: 200,
      }),
      prisma.rating.findMany({
        include: { rater: true },
        orderBy: { createdAt: "desc" },
        take: 200,
      }),
      prisma.competition.findMany({
        orderBy: { createdAt: "desc" },
        take: 200,
      }),
      prisma.report.findMany({
        include: { reporter: true },
        orderBy: { createdAt: "desc" },
        take: 200,
      }),
      prisma.platformSetting.findMany({
        orderBy: { id: "asc" },
      }),
      prisma.adminLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      prisma.user.count(),
      prisma.user.count({ where: { role: "user" } }),
      prisma.user.count({ where: { role: "super_admin" } }),
      prisma.photo.count(),
      prisma.rating.count(),
      prisma.competition.count(),
      prisma.report.count(),
    ]);

    const profiles = profilesResult.map((user) => ({
      id: user.id,
      email: user.email,
      name: user.name,
      display_name: user.displayName,
      username: user.username,
      role: user.role,
      account_status: user.accountStatus,
      status_reason: user.statusReason,
      status_updated_at: user.statusUpdatedAt,
      created_at: user.createdAt,
      updated_at: user.updatedAt,
    }));

    const profileNames = new Map(
      profilesResult.map((user) => [
        user.id,
        user.displayName || user.username || "Member",
      ])
    );

    const photos = photosResult.map((photo) => ({
      id: photo.id,
      user_id: photo.userId,
      image_url: photo.imageUrl,
      cloudinary_public_id: photo.cloudinaryPublicId,
      caption: photo.caption,
      slug: photo.slug,
      moderation_status: photo.moderationStatus,
      moderation_reason: photo.moderationReason,
      created_at: photo.createdAt,
      owner_name:
        profileNames.get(photo.userId) ??
        photo.user.displayName ??
        "Unknown",
    }));

    const ratings = ratingsResult.map((rating) => ({
      id: rating.id,
      photo_id: rating.photoId,
      rater_id: rating.raterId,
      score: rating.score,
      created_at: rating.createdAt,
      rater_name:
        profileNames.get(rating.raterId) ??
        rating.rater.displayName ??
        "Unknown",
    }));

    const competitions = competitionsResult.map((competition) => ({
      id: competition.id,
      slug: competition.slug,
      creator_id: competition.creatorId,
      opponent_id: competition.opponentId,
      status: competition.status,
      starts_at: competition.startsAt,
      ends_at: competition.endsAt,
      winner_id: competition.winnerId,
      created_at: competition.createdAt,
    }));

    const reports = reportsResult.map((report) => ({
      id: report.id,
      reporter_id: report.reporterId,
      reported_user_id: report.reportedUserId,
      photo_id: report.photoId,
      competition_id: report.competitionId,
      category: report.category,
      description: report.description,
      status: report.status,
      admin_notes: report.adminNotes,
      reviewed_by: report.reviewedBy,
      created_at: report.createdAt,
      updated_at: report.updatedAt,
      reporter_name: report.reporterId
        ? profileNames.get(report.reporterId) ??
          report.reporter?.displayName ??
          "Unknown"
        : "Deleted account",
    }));

    const settings = settingsResult.map((setting) => ({
      id: setting.id,
      value: setting.value,
      updated_by: setting.updatedBy,
      updated_at: setting.updatedAt,
    }));

    const logs = logsResult.map((log) => ({
      id: log.id,
      admin_id: log.adminId,
      action: log.action,
      target_type: log.targetType,
      target_id: log.targetId,
      details: log.details,
      created_at: log.createdAt,
    }));

    return NextResponse.json({
      stats: {
        accounts: userCount,
        users: regularCount,
        admins: adminCount,
        photos: photoCount,
        ratings: ratingCount,
        competitions: competitionCount,
        reports: reportCount,
      },
      profiles,
      photos,
      ratings,
      competitions,
      reports,
      settings,
      logs,
      errors: {
        profiles: null,
        photos: null,
        ratings: null,
        competitions: null,
        reports: null,
        settings: null,
        logs: null,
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
  const access = await authorize();

  if ("error" in access) {
    return NextResponse.json(
      { error: access.error },
      { status: access.status }
    );
  }

  return NextResponse.json(
    { error: "Creating additional privileged accounts is disabled." },
    { status: 403 }
  );
}

export async function PATCH(request: NextRequest) {
  try {
    const access = await authorize();

    if ("error" in access) {
      return NextResponse.json(
        { error: access.error },
        { status: access.status }
      );
    }

    const adminId = access.user.id;
    const body = await request.json();
    const action = String(body.action ?? "");

    if (action === "user_status") {
      const userId = String(body.user_id ?? "");
      const status = String(body.status ?? "");
      const reason = String(body.reason ?? "");

      if (
        !userId ||
        !["active", "suspended", "banned"].includes(status)
      ) {
        return NextResponse.json(
          { error: "Invalid account status." },
          { status: 400 }
        );
      }

      if (userId === adminId) {
        return NextResponse.json(
          { error: "You cannot change your own account status." },
          { status: 400 }
        );
      }

      const target = await prisma.user.findUnique({
        where: { id: userId },
        select: { role: true },
      });

      if (!target) {
        return NextResponse.json(
          { error: "Account not found." },
          { status: 404 }
        );
      }

      if (target.role === "super_admin") {
        return NextResponse.json(
          {
            error:
              "The super-admin account is protected.",
          },
          { status: 400 }
        );
      }

      await prisma.user.update({
        where: { id: userId },
        data: {
          accountStatus: status,
          statusReason: reason || null,
          statusUpdatedAt: new Date(),
        },
      });

      if (status !== "active") {
        await prisma.session.deleteMany({
          where: { userId },
        });
      }

      await logAction(
        adminId,
        `Changed account status to ${status}`,
        "profile",
        userId,
        { reason }
      );
    } else if (action === "photo_status") {
      const photoId = String(body.photo_id ?? "");
      const status = String(body.status ?? "");
      const reason = String(body.reason ?? "");

      if (
        !photoId ||
        !["pending", "approved", "rejected", "removed"].includes(status)
      ) {
        return NextResponse.json(
          { error: "Invalid photo moderation status." },
          { status: 400 }
        );
      }

      const photo = await prisma.photo.findUnique({
        where: { id: photoId },
        select: { id: true },
      });

      if (!photo) {
        return NextResponse.json(
          { error: "Photo not found." },
          { status: 404 }
        );
      }

      await prisma.photo.update({
        where: { id: photoId },
        data: {
          moderationStatus: status,
          moderationReason: reason || null,
        },
      });

      await logAction(
        adminId,
        `Photo marked ${status}`,
        "photo",
        photoId,
        { reason }
      );
    } else if (action === "report_update") {
      const reportId = String(body.report_id ?? "");
      const status = String(body.status ?? "");
      const notes = String(body.notes ?? "");

      if (
        !reportId ||
        !["open", "reviewing", "resolved", "dismissed"].includes(status)
      ) {
        return NextResponse.json(
          { error: "Invalid report status." },
          { status: 400 }
        );
      }

      const report = await prisma.report.findUnique({
        where: { id: reportId },
        select: { id: true },
      });

      if (!report) {
        return NextResponse.json(
          { error: "Report not found." },
          { status: 404 }
        );
      }

      await prisma.report.update({
        where: { id: reportId },
        data: {
          status,
          adminNotes: notes || null,
          reviewedBy: adminId,
          updatedAt: new Date(),
        },
      });

      await logAction(
        adminId,
        `Report marked ${status}`,
        "report",
        reportId
      );
    } else if (action === "setting_update") {
      const id = String(body.id ?? "");
      const value = body.value;

      if (!["platform", "moderation", "competitions"].includes(id)) {
        return NextResponse.json(
          { error: "Unknown setting." },
          { status: 400 }
        );
      }

      if (
        !value ||
        typeof value !== "object" ||
        Array.isArray(value)
      ) {
        return NextResponse.json(
          { error: "Invalid settings value." },
          { status: 400 }
        );
      }

      await prisma.platformSetting.upsert({
        where: { id },
        create: {
          id,
          value,
          updatedBy: adminId,
          updatedAt: new Date(),
        },
        update: {
          value,
          updatedBy: adminId,
          updatedAt: new Date(),
        },
      });

      await logAction(
        adminId,
        "Updated platform settings",
        "setting",
        id
      );
    } else {
      return NextResponse.json(
        { error: "Unknown admin action." },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("ADMIN PATCH ERROR:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Administrator action failed.",
      },
      { status: 500 }
    );
  }
}
