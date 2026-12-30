import type { Metadata } from "next";
import { defaultLocale, localePath, localesForPath, ogLocales, type Locale } from "./i18n";

export const SITE_URL = "https://www.purekit.dev";

export function alternateUrls(path: string) {
  return {
    ...Object.fromEntries(
      localesForPath(path).map((locale) => [locale, SITE_URL + localePath(locale, path)])
    ),
    "x-default": SITE_URL + localePath(defaultLocale, path),
  };
}

interface SEOParams {
  title: string;
  description: string;
  // Path without the locale prefix, e.g. "/jwt-decoder/".
  path: string;
  lang: Locale;
  keywords?: string[];
}

export function generateSEO({
  title,
  description,
  path,
  lang,
  keywords,
}: SEOParams): Metadata {
  const url = `${SITE_URL}${localePath(lang, path)}`;

  return {
    title: { absolute: title },
    description,
    keywords,
    alternates: {
      canonical: url,
      languages: alternateUrls(path),
    },
    openGraph: {
      title,
      description,
      url,
      siteName: "PureKit",
      locale: ogLocales[lang],
      alternateLocale: localesForPath(path).filter((l) => l !== lang).map((l) => ogLocales[l]),
      type: "website",
      images: [
        {
          url: `${SITE_URL}/og-image.png`,
          width: 1200,
          height: 630,
          alt: lang === "ar" ? "PureKit - أدوات المطوّرين" : "PureKit - Developer Tools",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [`${SITE_URL}/og-image.png`],
    },
  };
}

interface WebAppSchemaParams {
  name: string;
  description: string;
  url: string;
  lang?: Locale;
}

export function generateWebApplicationSchema({
  name,
  description,
  url,
  lang = defaultLocale,
}: WebAppSchemaParams) {
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name,
    description,
    url,
    inLanguage: lang,
    applicationCategory: "DeveloperApplication",
    operatingSystem: "Any",
    isAccessibleForFree: true,
    browserRequirements: lang === "ar" ? "يتطلب JavaScript" : "Requires JavaScript",
  };
}

export function generateFAQSchema(
  faq: { question: string; answer: string }[],
  lang: Locale = defaultLocale,
  url?: string
) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    inLanguage: lang,
    url,
    mainEntity: faq.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };
}
