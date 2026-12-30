import Script from "next/script";
import "./globals.css";
import { defaultLocale, getDictionary, toolSummaries } from "@/lib/i18n";
import { SITE_URL } from "@/lib/seo";
import { ANALYTICS_INIT, ANALYTICS_SCRIPT_SRC } from "@/lib/analytics";
import SiteDocument from "@/components/layout/SiteDocument";

const lang = defaultLocale;

export async function generateMetadata() {
  const t = await getDictionary(lang);

  return {
    title: {
      default: t.meta.siteTitle,
      template: t.meta.titleTemplate,
    },
    description: t.meta.siteDescription,
    metadataBase: new URL(SITE_URL),
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { nav, home, footer, tools } = await getDictionary(lang);
  return (
    <SiteDocument english={{ nav, home, footer, tools: toolSummaries(tools) }}>
      {children}
      <Script src={ANALYTICS_SCRIPT_SRC} />
      <Script id="site-init">{ANALYTICS_INIT}</Script>
    </SiteDocument>
  );
}
