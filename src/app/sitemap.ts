import type { MetadataRoute } from "next";

/**
 * Only explicitly public URLs belong in the sitemap.
 * Configure NEXT_PUBLIC_SITE_URL with the canonical production origin.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");
  if (!siteUrl) return [];

  return [
    {
      url: siteUrl,
      changeFrequency: "monthly",
      priority: 1,
    },
  ];
}
