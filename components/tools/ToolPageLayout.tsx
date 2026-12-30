import { localePath, type Locale } from "@/lib/i18n";
import { SITE_URL, generateWebApplicationSchema, generateFAQSchema } from "@/lib/seo";
import { getRelatedTools } from "@/lib/tools";
import { Badge } from "@/components/ui/badge";
import { Check } from "lucide-react";
import RelatedTools from "./RelatedTools";

interface ToolPageLayoutProps {
  lang: Locale;
  toolSlug: string;
  t: Record<string, unknown>;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}

export default function ToolPageLayout({
  lang,
  toolSlug,
  t,
  headerAction,
  children,
}: ToolPageLayoutProps) {
  const toolsT = t.tools as Record<string, Record<string, unknown>>;
  const toolT = toolsT[toolSlug];
  const common = t.common as Record<string, string>;

  const name = toolT.name as string;
  // Tools with a server-side step say what stays local instead of the default badge.
  const processingBadge = (toolT.processingBadge as string | undefined) ?? common.processedLocally;
  const shortDescription = toolT.shortDescription as string;
  const features = toolT.features as { title: string; items: string[] };
  const beforeAfterExample = toolT.beforeAfterExample as { title: string; before: { src: string; alt: string; label: string }; after: { src: string; alt: string; label: string } } | undefined;
  const howToUse = toolT.howToUse as { title: string; steps: string[] };
  const understanding = toolT.understanding as { title: string; intro: string; sections: { heading: string; content: string }[] } | undefined;
  const faq = toolT.faq as { question: string; answer: string }[];

  const relatedTools = getRelatedTools(toolSlug);

  const webAppSchema = generateWebApplicationSchema({
    name,
    description: shortDescription,
    url: `${SITE_URL}${localePath(lang, `/${toolSlug}/`)}`,
  });

  const faqSchema = faq?.length ? generateFAQSchema(faq) : null;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      {/* Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(webAppSchema) }}
      />
      {faqSchema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
        />
      )}

      {/* Header */}
      <div className="mb-6 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {name}
          </h1>
          {headerAction}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-muted-foreground">{shortDescription}</p>
          <Badge variant="outline" className="text-xs shrink-0">
            {processingBadge}
          </Badge>
        </div>
      </div>

      {/* Tool Area */}
      <div className="mb-12">{children}</div>

      {/* Features */}
      {features && (
        <section className="mb-10">
          <h2 className="text-xl font-semibold mb-4">{features.title}</h2>
          <ul className="space-y-2">
            {features.items.map((item, i) => (
              <li key={i} className="flex gap-2 text-muted-foreground">
                <Check className="h-5 w-5 shrink-0 text-primary mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Before / After Example */}
      {beforeAfterExample && (
        <section className="mb-10">
          <h2 className="text-xl font-semibold mb-4">{beforeAfterExample.title}</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <p className="text-sm font-medium text-muted-foreground">{beforeAfterExample.before.label}</p>
              <div className="border border-border rounded-lg overflow-hidden bg-muted/20">
                <img
                  src={beforeAfterExample.before.src}
                  alt={beforeAfterExample.before.alt}
                  className="w-full h-auto"
                  loading="lazy"
                />
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-sm font-medium text-muted-foreground">{beforeAfterExample.after.label}</p>
              <div className="border border-border rounded-lg overflow-hidden bg-muted/20">
                <img
                  src={beforeAfterExample.after.src}
                  alt={beforeAfterExample.after.alt}
                  className="w-full h-auto"
                  loading="lazy"
                />
              </div>
            </div>
          </div>
        </section>
      )}

      {/* How to Use */}
      {howToUse && (
        <section className="mb-10">
          <h2 className="text-xl font-semibold mb-4">{howToUse.title}</h2>
          <ol className="space-y-3">
            {howToUse.steps.map((step, i) => (
              <li key={i} className="flex gap-3 text-muted-foreground">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-medium">
                  {i + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* Understanding Section (Educational Content) */}
      {understanding && (
        <section className="mb-10">
          <h2 className="text-xl font-semibold mb-4">{understanding.title}</h2>
          <p className="text-muted-foreground mb-6 leading-relaxed">
            {understanding.intro}
          </p>
          <div className="space-y-6">
            {understanding.sections.map((section, i) => (
              <div key={i}>
                <h3 className="text-lg font-semibold mb-2">{section.heading}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {section.content}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* FAQ */}
      {faq && faq.length > 0 && (
        <section className="mb-10">
          <h2 className="text-xl font-semibold mb-4">{common.faq}</h2>
          <div className="space-y-4">
            {faq.map((item, i) => (
              <div key={i} className="border border-border rounded-lg p-4">
                <h3 className="font-medium mb-2">{item.question}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {item.answer}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Related Tools */}
      {relatedTools.length > 0 && (
        <RelatedTools
          lang={lang}
          relatedTools={relatedTools}
          t={t}
          title={common.relatedTools}
        />
      )}
    </div>
  );
}
