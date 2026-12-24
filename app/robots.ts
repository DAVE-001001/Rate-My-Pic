import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl =
    process.env.NEXT_PUBLIC_SITE_URL || "https://rate-my-pic.vercel.app";

  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/explore", "/p/"],
      disallow: ["/admin", "/api/", "/dashboard", "/login", "/signup", "/competitions/new"],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
