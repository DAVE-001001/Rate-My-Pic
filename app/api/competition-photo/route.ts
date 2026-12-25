import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { randomUUID } from "crypto";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import cloudinary from "@/lib/cloudinary";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const session = await auth.api.getSession({ headers: await headers() });

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Please log in first." }, { status: 401 });
    }

    const form = await request.formData();
    const file = form.get("file");
    const caption = String(form.get("caption") || "").trim();

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Choose a photo." }, { status: 400 });
    }

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      return NextResponse.json({ error: "Use JPG, PNG, or WEBP." }, { status: 400 });
    }

    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ error: "Photo must be smaller than 5 MB." }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const dataUri = `data:${file.type};base64,${buffer.toString("base64")}`;

    const uploaded = await cloudinary.uploader.upload(dataUri, {
      folder: "rate-my-pic/photos",
      resource_type: "image",
    });

    try {
      const photo = await prisma.photo.create({
        data: {
          userId: session.user.id,
          imageUrl: uploaded.secure_url,
          cloudinaryPublicId: uploaded.public_id,
          caption: caption.slice(0, 150) || null,
          slug: randomUUID().replaceAll("-", "").slice(0, 12),
        },
        select: { id: true, imageUrl: true, caption: true, slug: true },
      });

      return NextResponse.json({ photo });
    } catch (error) {
      await cloudinary.uploader.destroy(uploaded.public_id);
      throw error;
    }
  } catch (error) {
    console.error("COMPETITION PHOTO UPLOAD ERROR:", error);
    return NextResponse.json(
      { error: "Could not upload your competition photo. Check Cloudinary configuration." },
      { status: 500 }
    );
  }
}
