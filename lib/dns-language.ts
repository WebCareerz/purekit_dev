const LANGUAGE_KEY = "purekit.dns.language";

export function rememberDnsLanguage(language: "en" | "ar") {
  try {
    localStorage.setItem(LANGUAGE_KEY, language);
  } catch {
    // The URL still records the choice if storage is blocked.
  }
}

export function preferArabicOnLegacyEntry(
  saved: string | null,
  referrer: string,
  origin: string,
  browserLanguage: string
): boolean {
  if (saved === "en") return false;
  if (!referrer) return saved === "ar";
  try {
    const source = new URL(referrer);
    if (source.origin === origin) return false;
    return saved === "ar" || source.hostname === "munir4tech.blogspot.com"
      || /^ar(-|$)/i.test(browserLanguage);
  } catch {
    return false;
  }
}

export function isLegacyArabicVisit() {
  // A client-side navigation still has the original document's referrer.
  // Only consider new document entries, never reloads or history traversal.
  const [entry] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  if (!entry || entry.type !== "navigate" || new URL(entry.name).pathname !== location.pathname) {
    return false;
  }

  let saved = null;
  try {
    saved = localStorage.getItem(LANGUAGE_KEY);
  } catch {
    // Private browsers can still use the original referring link.
  }
  return preferArabicOnLegacyEntry(saved, document.referrer, location.origin, navigator.language);
}
