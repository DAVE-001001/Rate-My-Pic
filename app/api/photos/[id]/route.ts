import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import cloudinary from "@/lib/cloudinary";

export const runtime = "nodejs";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth.api.getSession({ headers: await headers() });

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Please log in again." }, { status: 401 });
    }

    const { id } = await params;

    const photo = await prisma.photo.findFirst({
      where: { id, userId: session.user.id },
      select: {
        id: true,
        cloudinaryPublicId: true,
      },
    });

    if (!photo) {
      return NextResponse.json(
        { error: "You cannot delete this picture." },
        { status: 404 }
      );
    }

    const competitionUsage = await prisma.competitionEntry.count({
      where: { photoId: id },
    });

    if (competitionUsage > 0) {
      return NextResponse.json(
        { error: "This picture is being used in a competition and cannot be deleted yet." },
        { status: 409 }
      );
    }

    await prisma.photo.delete({
      where: { id },
    });

    let cleanupWarning: string | null = null;

    if (photo.cloudinaryPublicId) {
      try {
        await cloudinary.uploader.destroy(photo.cloudinaryPublicId, {
          resource_type: "image",
        });
      } catch (error) {
        console.error("CLOUDINARY PHOTO CLEANUP ERROR:", error);
        cleanupWarning = "The picture was deleted from your account, but image cleanup failed.";
      }
    }

    return NextResponse.json({
      success: true,
      warning: cleanupWarning,
    });
  } catch (error) {
    console.error("PHOTO DELETE ERROR:", error);
    return NextResponse.json(
      { error: "Could not delete this picture. Please try again." },
      { status: 500 }
    );
  }
}
