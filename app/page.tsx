import { defaultLocale, getDictionary, toolSummaries } from "@/lib/i18n";
import { generateSEO } from "@/lib/seo";
import { Badge } from "@/components/ui/badge";
import ToolGrid from "@/components/tools/ToolGrid";

export async function generateMetadata() {
  const { meta } = await getDictionary(defaultLocale);
  return generateSEO({
    title: meta.siteTitle,
    description: meta.siteDescription,
    path: "/",
    lang: defaultLocale,
    keywords: meta.keywords,
  });
}

export default async function HomePage() {
  const { home, tools } = await getDictionary(defaultLocale);
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-7 sm:py-12">
      <div className="text-center mb-5 space-y-3">
        <Badge variant="secondary">{home.badge}</Badge>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">{home.title}</h1>
        <p className="mx-auto max-w-2xl text-sm sm:text-base text-muted-foreground">{home.subtitle}</p>
      </div>
      <ToolGrid lang={defaultLocale} toolsT={toolSummaries(tools)} home={home} />
    </div>
  );
}
