export interface ToolDefinition {
  slug: string;
  categoryKey: string;
  icon: string;
  relatedSlugs: string[];
  searchTerms: string[];
}

export interface CategoryDefinition {
  key: string;
  tools: string[];
}

export const categories: CategoryDefinition[] = [
  {
    key: "formatters",
    tools: ["html-viewer"],
  },
  {
    key: "encodersDecoders",
    tools: ["jwt-decoder", "gzip-compress-decompress"],
  },
  {
    key: "generators",
    tools: ["uuid-generator"],
  },
  {
    key: "textTools",
    tools: ["json-diff", "php-version-checker", "php2shell-checker"],
  },
  {
    key: "imageTools",
    tools: ["gemini-watermark-remover"],
  },
  {
    key: "networkTools",
    tools: ["dns-speed-test"],
  },
];

export const tools: Record<string, ToolDefinition> = {
  "uuid-generator": {
    slug: "uuid-generator",
    categoryKey: "generators",
    icon: "Fingerprint",
    relatedSlugs: ["jwt-decoder", "json-diff", "gzip-compress-decompress"],
    searchTerms: ["uuid", "guid", "unique", "id", "random", "generate", "v4"],
  },
  "jwt-decoder": {
    slug: "jwt-decoder",
    categoryKey: "encodersDecoders",
    icon: "Key",
    relatedSlugs: ["json-diff", "uuid-generator", "gzip-compress-decompress"],
    searchTerms: ["jwt", "json web token", "decode", "token", "auth", "bearer", "claims", "header", "payload"],
  },

  "gzip-compress-decompress": {
    slug: "gzip-compress-decompress",
    categoryKey: "encodersDecoders",
    icon: "Archive",
    relatedSlugs: ["jwt-decoder", "json-diff", "uuid-generator"],
    searchTerms: ["gzip", "gunzip", "gzip decode", "gzip encode", "extract", "compress", "decompress", "gz", "compression", "archive", "deflate"],
  },

  "html-viewer": {
    slug: "html-viewer",
    categoryKey: "formatters",
    icon: "Eye",
    relatedSlugs: ["json-diff", "jwt-decoder", "gzip-compress-decompress"],
    searchTerms: ["html", "preview", "live", "render", "viewer", "code", "visual"],
  },
  "json-diff": {
    slug: "json-diff",
    categoryKey: "textTools",
    icon: "GitCompare",
    relatedSlugs: ["jwt-decoder", "html-viewer", "uuid-generator"],
    searchTerms: ["json", "diff", "compare", "objects", "files", "difference", "comparison"],
  },
  "gemini-watermark-remover": {
    slug: "gemini-watermark-remover",
    categoryKey: "imageTools",
    icon: "Eraser",
    relatedSlugs: ["html-viewer", "json-diff", "uuid-generator"],
    searchTerms: ["gemini", "watermark", "remove", "remover", "ai", "google", "image", "clean", "logo", "cleaner", "star", "icon", "mark", "free", "online", "delete"],
  },
  "php-version-checker": {
    slug: "php-version-checker",
    categoryKey: "textTools",
    icon: "FileCode2",
    relatedSlugs: ["php2shell-checker", "dns-speed-test", "jwt-decoder"],
    searchTerms: ["php", "version", "checker", "website", "phpinfo", "site", "lookup", "eol", "end of life", "supported", "compatibility", "minimum", "upgrade", "php 8", "php 7"],
  },
  "php2shell-checker": {
    slug: "php2shell-checker",
    categoryKey: "textTools",
    icon: "ShieldAlert",
    relatedSlugs: ["php-version-checker", "dns-speed-test", "jwt-decoder"],
    searchTerms: ["php2shell", "php", "vulnerability", "cve-2026-109618", "cve-2026-109619", "rce", "security", "patch", "exploit", "checker"],
  },
  "dns-speed-test": {
    slug: "dns-speed-test",
    categoryKey: "networkTools",
    icon: "Gauge",
    relatedSlugs: ["php-version-checker", "php2shell-checker", "jwt-decoder"],
    searchTerms: [
      "dns",
      "dns speed test",
      "dns benchmark",
      "dns latency",
      "fastest dns",
      "dns server",
      "doh",
      "dns over https",
      "cloudflare",
      "1.1.1.1",
      "8.8.8.8",
      "google dns",
      "quad9",
      "opendns",
      "adguard",
      "ping",
      "resolver",
      "network",
    ],
  },
};

export const allToolSlugs = Object.keys(tools);

export function getToolBySlug(slug: string): ToolDefinition | undefined {
  return tools[slug];
}

export function getRelatedTools(slug: string): ToolDefinition[] {
  const tool = tools[slug];
  if (!tool) return [];
  return tool.relatedSlugs
    .map((s) => tools[s])
    .filter(Boolean);
}

export function getCategoryForTool(slug: string): CategoryDefinition | undefined {
  return categories.find((c) => c.tools.includes(slug));
}

// Curated from the last 30 days of tool sessions. Keep the static export independent
// of the private analytics API. Unlisted tools still appear in the directory.
export const popularTools = [
  "dns-speed-test", "php-version-checker", "gzip-compress-decompress",
  "jwt-decoder", "json-diff", "uuid-generator",
];

export const directory = [...popularTools, ...allToolSlugs.filter((slug) => !popularTools.includes(slug))];

function normalizeSearch(text: string) {
  return text.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export function searchTools(query: string, labels: Record<string, { name?: string; shortDescription?: string }>) {
  if (!query.trim()) return directory;
  const phrase = normalizeSearch(query);
  if (!phrase) return [];
  const tokens = phrase.split(" ").filter((word) => !["online", "free", "tool", "tools"].includes(word));
  if (!tokens.length) return directory;
  const ranked = [];
  for (const slug of directory) {
    const name = normalizeSearch(labels[slug]?.name || slug);
    const keywords = normalizeSearch([slug, ...tools[slug].searchTerms].join(" "));
    const description = normalizeSearch(labels[slug]?.shortDescription ?? "");
    const fields = [name, keywords, description];
    if (!tokens.every((token) => fields.some((field) => field.includes(token)))) continue;
    const score = (name === phrase ? 100 : name.includes(phrase) ? 50 : 0)
      + tokens.reduce((sum, token) => sum + (name.includes(token) ? 5 : keywords.includes(token) ? 2 : 1), 0);
    ranked.push({ slug, score });
  }
  return ranked.sort((a, b) => b.score - a.score).map(({ slug }) => slug);
}
