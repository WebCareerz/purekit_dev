import { useCallback, useEffect, useMemo, useRef } from "react";
import { trackEvent } from "@/lib/analytics";
import { searchTools } from "@/lib/tools";

type Placement = "home_search" | "header_search";

export function useToolSearch(
  query: string,
  labels: Record<string, { name?: string; shortDescription?: string }>,
  placement: Placement,
) {
  const matches = useMemo(() => searchTools(query, labels), [query, labels]);
  const reported = useRef(false);
  const searching = !!query.trim();

  // Report one settled outcome per search, even when selection precedes the timer.
  const report = useCallback(() => {
    if (!searching || reported.current) return;
    reported.current = true;
    trackEvent("Tool Search", { placement, outcome: matches.length ? "matched" : "empty" });
  }, [matches, placement, searching]);

  useEffect(() => {
    reported.current = false;
    if (!searching) return;
    const timer = setTimeout(report, 700);
    return () => clearTimeout(timer);
  }, [query, searching, report]);

  function select(slug: string, section?: "popular" | "more") {
    if (!matches.includes(slug)) return;
    report();
    trackEvent("Tool Select", { tool: slug, placement: section ?? placement });
  }

  return { matches, searching, select };
}
