import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;

  try {
    const photo = await prisma.photo.findUnique({
      where: { slug },
      select: {
        id: true,
        slug: true,
        imageUrl: true,
      },
    });

    return NextResponse.json({
      success: !!photo,
      photoFound: !!photo,
      slug,
      imageUrlPresent: !!photo?.imageUrl,
      photoId: photo?.id ?? null,
    });
  } catch (error) {
    console.error("PHOTO CHECK ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        problem: "Photo database query failed.",
      },
      { status: 500 }
    );
  }
}
