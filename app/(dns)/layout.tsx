import { defaultLocale, getDictionary, toolSummaries } from "@/lib/i18n";
import DnsSpeedTest from "@/components/tools/DnsSpeedTest";

// Keep one benchmark mounted while Next changes the route and its metadata.
// The two leaf pages only own their language-specific metadata.
export default async function DnsLayout({ children }: { children: React.ReactNode }) {
  const { common, tools } = await getDictionary(defaultLocale);
  const english = {
    common,
    tools: { ...toolSummaries(tools), "dns-speed-test": tools["dns-speed-test"] },
  };
  return (
    <>
      <DnsSpeedTest t={english} />
      {children}
    </>
  );
}
