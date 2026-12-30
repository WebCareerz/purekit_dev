export const locales = ["en", "ar"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale = "en";
export const dnsTestPath = "/dns-speed-test/";

// Only expose translations that actually have a static page.
export function localesForPath(path: string): readonly Locale[] {
  return path === dnsTestPath ? locales : [defaultLocale];
}

export type LocalizedString = Record<Locale, string>;

export const localeNames: Record<Locale, string> = {
  en: "English",
  ar: "العربية",
};

export const ogLocales: Record<Locale, string> = {
  en: "en_US",
  ar: "ar_AR",
};

// The default locale is served at the site root; other locales live under /{locale}/.
export function localePath(locale: Locale, path: string): string {
  return locale === defaultLocale || !localesForPath(path).includes(locale)
    ? path
    : `/${locale}${path}`;
}

export function dnsLocale(pathname: string): Locale | undefined {
  const path = pathname.endsWith("/") ? pathname : pathname + "/";
  return locales.find((locale) => localePath(locale, dnsTestPath) === path);
}

export function isValidLocale(locale: string): locale is Locale {
  return locales.includes(locale as Locale);
}

// Navigation and related-tool cards only need these two fields.
export function toolSummaries(tools: Record<string, { name: string; shortDescription: string }>) {
  return Object.fromEntries(
    Object.entries(tools).map(([slug, { name, shortDescription }]) => [
      slug,
      { name, shortDescription },
    ])
  );
}

export async function getDictionary(locale: Locale) {
  if (locale === "ar") return import("@/i18n/dns/ar.json").then((m) => m.default);
  return import(`@/i18n/${locale}.json`).then((m) => m.default);
}
