import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    return NextResponse.json({
      success: false,
      problem: "Production Supabase environment variables are missing",
      urlPresent: !!url,
      serviceKeyPresent: !!key,
    }, { status: 500 });
  }

  const supabase = createClient(url, key);

  const { data, error } = await supabase
    .from("photos")
    .select("id,slug,image_url")
    .eq("slug", slug)
    .maybeSingle();

  if (error) {
    return NextResponse.json({
      success: false,
      problem: "Supabase query failed",
      error: error.message,
      code: error.code,
    }, { status: 500 });
  }

  return NextResponse.json({
    success: !!data,
    photoFound: !!data,
    slug,
    imageUrlPresent: !!data?.image_url,
    photoId: data?.id ?? null,
  });
}
