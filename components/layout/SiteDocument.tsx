"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { defaultLocale, dnsLocale, dnsTestPath, localePath } from "@/lib/i18n";
import { isLegacyArabicVisit } from "@/lib/dns-language";
import arabic from "@/i18n/dns/shell-ar.json";
import Header from "./Header";
import Footer from "./Footer";

// Render the correct document language both at static export and on soft navigation.
export default function SiteDocument({
  children,
  english,
}: {
  children: React.ReactNode;
  english: Record<string, unknown>;
}) {
  const lang = dnsLocale(usePathname()) ?? defaultLocale;
  const t = lang === "ar" ? arabic : english;
  const router = useRouter();

  // Check once per document. The original referrer survives client navigation.
  useEffect(() => {
    if (dnsLocale(location.pathname) !== "en" || !isLegacyArabicVisit()) return;
    // A navigation during hydration can leave both sets of metadata in the head.
    // Wait for idle time and never interrupt a visitor who has already acted.
    const replaceEntry = () => {
      if (dnsLocale(location.pathname) !== "en" || document.activeElement !== document.body) return;
      router.replace(localePath("ar", dnsTestPath) + location.search + location.hash, {
        scroll: false,
      });
    };
    if (window.requestIdleCallback) {
      const idle = window.requestIdleCallback(replaceEntry, { timeout: 1000 });
      return () => window.cancelIdleCallback(idle);
    }
    const timer = setTimeout(replaceEntry, 100);
    return () => clearTimeout(timer);
  }, [router]);

  return (
    <html lang={lang} dir={lang === "ar" ? "rtl" : "ltr"}>
      <body className="font-sans antialiased min-h-screen flex flex-col bg-background text-foreground">
        <Header lang={lang} t={t} />
        <main className="flex-1">{children}</main>
        <Footer lang={lang} t={t} />
      </body>
    </html>
  );
}
