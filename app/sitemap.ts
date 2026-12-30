import type { MetadataRoute } from "next";
import { localePath, localesForPath } from "@/lib/i18n";
import { alternateUrls, SITE_URL } from "@/lib/seo";
import { allToolSlugs } from "@/lib/tools";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();

  function entries(
    path: string,
    changeFrequency: "weekly" | "monthly" | "yearly",
    priority: number
  ): MetadataRoute.Sitemap {
    return localesForPath(path).map((locale) => ({
      url: SITE_URL + localePath(locale, path),
      lastModified,
      changeFrequency,
      priority,
      alternates: { languages: alternateUrls(path) },
    }));
  }

  return [
    ...entries("/", "weekly", 1),
    ...allToolSlugs.flatMap((slug) => entries(`/${slug}/`, "monthly", 0.9)),
    ...["privacy", "terms", "contact"].flatMap((slug) => entries(`/${slug}/`, "yearly", 0.3)),
  ];
}
