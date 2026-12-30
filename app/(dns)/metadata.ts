import { dnsTestPath, getDictionary, type Locale } from "@/lib/i18n";
import { generateSEO } from "@/lib/seo";

export async function dnsMetadata(lang: Locale) {
  const t = await getDictionary(lang);
  const tool = t.tools["dns-speed-test"];
  return generateSEO({
    title: tool.metaTitle,
    description: tool.metaDescription,
    keywords: tool.keywords,
    path: dnsTestPath,
    lang,
  });
}
