import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const session = await auth.api.getSession({ headers: await headers() });

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Please log in to rate this picture." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const photoId = String(body.photoId || "");
    const score = Number(body.score);

    if (!photoId || !Number.isInteger(score) || score < 1 || score > 10) {
      return NextResponse.json(
        { error: "Please select a valid rating from 1 to 10." },
        { status: 400 }
      );
    }

    const photo = await prisma.photo.findUnique({
      where: { id: photoId },
      select: { id: true, userId: true },
    });

    if (!photo) {
      return NextResponse.json(
        { error: "This picture could not be found." },
        { status: 404 }
      );
    }

    if (photo.userId === session.user.id) {
      return NextResponse.json(
        { error: "You cannot rate your own picture." },
        { status: 403 }
      );
    }

    await prisma.rating.upsert({
      where: {
        photoId_raterId: {
          photoId,
          raterId: session.user.id,
        },
      },
      create: {
        photoId,
        raterId: session.user.id,
        score,
      },
      update: { score },
    });

    return NextResponse.json({
      success: true,
      message: "Your rating has been submitted!",
    });
  } catch (error) {
    console.error("PHOTO RATING ERROR:", error);

    return NextResponse.json(
      { error: "Could not submit your rating. Please try again." },
      { status: 500 }
    );
  }
}
