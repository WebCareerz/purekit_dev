"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Archive, Eraser, Eye, FileCode2, Fingerprint, Gauge, GitCompare, Key, Search, ShieldAlert, X } from "lucide-react";
import { directory, popularTools } from "@/lib/tools";
import { localePath, type Locale } from "@/lib/i18n";
import { useToolSearch } from "./useToolSearch";

const icons: Record<string, typeof Gauge> = {
  "dns-speed-test": Gauge,
  "php-version-checker": FileCode2,
  "gzip-compress-decompress": Archive,
  "jwt-decoder": Key,
  "json-diff": GitCompare,
  "uuid-generator": Fingerprint,
  "html-viewer": Eye,
  "gemini-watermark-remover": Eraser,
  "php2shell-checker": ShieldAlert,
};

type ToolGridProps = {
  lang: Locale;
  home: typeof import("@/i18n/en.json")["home"];
  toolsT: Record<string, { name: string; shortDescription: string }>;
};

export default function ToolGrid({ lang, toolsT, home }: ToolGridProps) {
  const [query, setQuery] = useState("");
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const { matches, searching, select } = useToolSearch(query, toolsT, "home_search");

  function section(title: string, slugs: string[], placement?: "popular" | "more") {
    return (
      <section>
        <h2 className="text-lg sm:text-xl font-semibold tracking-tight mb-3 sm:mb-4">{title}</h2>
        <div className="grid gap-3 sm:gap-4 md:grid-cols-2 lg:grid-cols-3">
          {slugs.map((slug) => {
            const Icon = icons[slug] ?? FileCode2;
            return (
              <Link
                key={slug}
                href={localePath(lang, "/" + slug + "/")}
                onClick={() => select(slug, placement)}
                className="group flex gap-3 sm:gap-4 p-4 sm:p-5 rounded-xl border bg-card text-card-foreground shadow-xs hover:border-foreground/35 hover:shadow-sm transition-all focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="flex shrink-0 items-center justify-center size-10 rounded-lg bg-muted group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                  <Icon className="size-5" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-base font-semibold leading-snug">{toolsT[slug].name}</h3>
                    <ArrowUpRight aria-hidden className="mt-1 size-4 shrink-0 text-muted-foreground group-hover:text-foreground" />
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {home.descriptions[slug as keyof typeof home.descriptions] ?? toolsT[slug].shortDescription}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-7 sm:space-y-9">
      <div role="search" className="relative mx-auto max-w-2xl">
        <Search className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <input
          ref={inputRef}
          type="search"
          aria-label={home.searchPlaceholder}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "Escape") setQuery("");
            if (e.key === "Enter" && searching && matches[0]) {
              select(matches[0]);
              router.push(localePath(lang, "/" + matches[0] + "/"));
            }
          }}
          placeholder={home.searchPlaceholder}
          className="h-12 w-full rounded-xl border bg-background px-12 text-base shadow-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/50 [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <button
            type="button"
            aria-label={home.clearSearch}
            className="absolute end-1 top-1 flex size-10 items-center justify-center rounded-lg hover:bg-muted"
            onClick={() => {
              setQuery("");
              inputRef.current?.focus();
            }}
          >
            <X className="size-4" aria-hidden />
          </button>
        )}
      </div>
      {searching ? (
        <div aria-live="polite">
          {matches.length ? section(home.results + " (" + matches.length + ")", matches)
            : <p className="text-center text-muted-foreground py-8">{home.noResults}</p>}
        </div>
      ) : (
        <>
          {section(home.mostPopular, popularTools, "popular")}
          {section(home.moreTools, directory.slice(popularTools.length), "more")}
        </>
      )}
    </div>
  );
}
