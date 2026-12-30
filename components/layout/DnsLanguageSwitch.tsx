"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Languages } from "lucide-react";
import { Button } from "@/components/ui/button";
import { rememberDnsLanguage } from "@/lib/dns-language";
import { dnsTestPath, localeNames, localePath, type Locale } from "@/lib/i18n";

export default function DnsLanguageSwitch({ lang }: { lang: Locale }) {
  const router = useRouter();
  const target = lang === "ar" ? "en" : "ar";
  const href = localePath(target, dnsTestPath);

  return (
    <Button asChild variant="secondary" size="sm" className="h-10 rounded-full text-xs sm:h-8">
      <Link
        lang={target}
        hrefLang={target}
        href={href}
        scroll={false}
        onNavigate={(event) => {
          rememberDnsLanguage(target);
          if (location.search || location.hash) {
            event.preventDefault();
            router.push(href + location.search + location.hash, { scroll: false });
          }
        }}
      >
        <Languages aria-hidden />
        {localeNames[target]}
      </Link>
    </Button>
  );
}
