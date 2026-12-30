// Self-hosted analytics, loaded same-origin through functions/rks6/[[path]].ts.
// ANALYTICS_PREFIX must match that folder name. The site id is the analytics script id
// without its "pa-" prefix.
export const ANALYTICS_PREFIX = "rks6";
export const ANALYTICS_SITE_ID = "0_IgvocUGxXSORD8NySwn";

export const ANALYTICS_SCRIPT_SRC = `/${ANALYTICS_PREFIX}/${ANALYTICS_SITE_ID}.js`;

// The installation snippet's second script, unchanged apart from the endpoint option.
export const ANALYTICS_INIT = `window.plausible=window.plausible||function(){(plausible.q=plausible.q||[]).push(arguments)},plausible.init=plausible.init||function(i){plausible.o=i||{}};
plausible.init({ endpoint: "/${ANALYTICS_PREFIX}/e" })`;

type EventProps = Record<string, string>;

declare global {
  interface Window {
    plausible?: (event: string, options?: { props?: EventProps }) => void;
  }
}

// Custom event (Plausible v3 tracker: plausible(name, { props })). Calls made before the
// script loads are queued by the init snippet above. Analytics must never break a tool.
export function trackEvent(name: string, props: EventProps) {
  try {
    window.plausible?.(name, { props });
  } catch {
    // ignore
  }
}

// Finite categories only. Never pass user input, filenames, addresses or exception messages.
export type ToolContext = {
  tool: "gzip-compress-decompress" | "jwt-decoder" | "json-diff" | "uuid-generator"
    | "html-viewer" | "gemini-watermark-remover" | "php-version-checker" | "php2shell-checker"
    | "dns-speed-test";
  mode: "compress" | "decompress" | "decode" | "compare" | "generate" | "preview"
    | "image" | "website" | "version" | "code" | "csv" | "settings";
  source?: "file" | "text" | "example" | "input" | "fallback" | "shortcut";
  language?: "en" | "ar";
};

type ToolEvent = "Tool Start" | "Tool Complete" | "Tool Error" | "Tool Copy" | "Tool Download";
type ToolOutcome = "empty" | "invalid" | "failed" | "same" | "different" | "text" | "binary"
  | "large" | "applied" | "unchanged" | "partial" | "hidden" | "blocked" | "found" | "unknown"
  | "single" | "all" | "zip" | "header" | "payload" | "signature" | "snippet" | "copy_failed"
  | "download_failed" | "paste_failed" | "invalid_left" | "invalid_right";

export function trackTool(event: ToolEvent, context: ToolContext, outcome?: ToolOutcome) {
  const { tool, mode, source, language } = context;
  const props: EventProps = { tool, mode };
  if (source) props.source = source;
  if (language) props.language = language;
  if (outcome) props.outcome = outcome;
  trackEvent(event, props);
}
