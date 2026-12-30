import { defaultLocale, getDictionary } from "@/lib/i18n";
import { generateSEO } from "@/lib/seo";
import DnsSpeedTest from "@/components/tools/DnsSpeedTest";

const lang = defaultLocale;

export async function generateMetadata() {
  const t = await getDictionary(lang);
  const toolT = (t.tools as Record<string, Record<string, unknown>>)[
    "dns-speed-test"
  ];

  return generateSEO({
    title: toolT.metaTitle as string,
    description: toolT.metaDescription as string,
    path: "/dns-speed-test/",
    lang,
    keywords: toolT.keywords as string[],
  });
}

export default async function DnsSpeedTestPage() {
  const t = await getDictionary(lang);

  return <DnsSpeedTest t={t} />;
}
