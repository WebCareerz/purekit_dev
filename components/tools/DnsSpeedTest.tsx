"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  Globe,
  Languages,
  Play,
  Plus,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  Square,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import ToolPageLayout from "./ToolPageLayout";
import DnsResults, { fill, type DnsLabels, type DnsRun } from "./DnsResults";
import arabic from "@/i18n/dns/ar.json";
import { trackEvent } from "@/lib/analytics";
import {
  DNS_PROVIDERS,
  benchmarkResolver,
  buildDomainList,
  dnsRanks,
  parseCustomDomains,
  validateCustomDohUrl,
  type DnsProvider,
  type DnsRecordType,
  type DnsTestMode,
  type ResolverBenchmarkResult,
} from "@/lib/dns-speed-test";

const QUERY_COUNT_OPTIONS = [5, 10, 20] as const;
const LANGUAGE_KEY = "purekit.dns.language";
type Language = "en" | "ar";

function preferredLanguage(): Language {
  try {
    const saved = localStorage.getItem(LANGUAGE_KEY);
    if (saved === "ar" || saved === "en") return saved;
  } catch {
    /* Storage may be disabled. */
  }
  return /^ar(-|$)/i.test(navigator.language) ? "ar" : "en";
}

function subscribeLanguage(update: () => void) {
  window.addEventListener("languagechange", update);
  return () => window.removeEventListener("languagechange", update);
}

// Keep the canonical URL and English static export. The language control
// switches the entire tool in place, including an active test and its results.
export default function DnsSpeedTest({ t }: { t: typeof import("@/i18n/en.json") }) {
  const preferred = useSyncExternalStore(
    subscribeLanguage,
    preferredLanguage,
    (): Language => "en"
  );
  const [override, setOverride] = useState<Language>();
  const language = override ?? preferred;
  const ar = language === "ar";
  const dict = ar ? arabic : t;
  const other = ar ? "en" : "ar";

  function toggleLanguage() {
    setOverride(other);
    try {
      localStorage.setItem(LANGUAGE_KEY, other);
    } catch {
      /* Keep the in-memory choice. */
    }
  }

  return (
    <div dir={ar ? "rtl" : "ltr"} lang={language}>
      <ToolPageLayout
        lang="en"
        toolSlug="dns-speed-test"
        t={dict}
        headerAction={
          <Button
            type="button"
            variant="outline"
            lang={other}
            onClick={toggleLanguage}
            className="min-h-10"
          >
            <Languages aria-hidden />
            {ar ? "English" : "العربية"}
          </Button>
        }
      >
        <Benchmark toolT={dict.tools["dns-speed-test"]} language={language} />
      </ToolPageLayout>
    </div>
  );
}

function Benchmark({ toolT, language }: { toolT: DnsLabels; language: Language }) {
  const [customProviders, setCustomProviders] = useState<DnsProvider[]>([]);
  const allProviders = useMemo(() => [...DNS_PROVIDERS, ...customProviders], [customProviders]);

  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    DNS_PROVIDERS.filter((p) => p.defaultEnabled).map((p) => p.id)
  );
  const [mode, setMode] = useState<DnsTestMode>("popular");
  const [queryCount, setQueryCount] = useState<number>(5);
  const [recordType, setRecordType] = useState<DnsRecordType>("A");
  const [customDomainsText, setCustomDomainsText] = useState(
    "google.com, github.com, cloudflare.com, wikipedia.org, amazon.com"
  );
  const [showConfig, setShowConfig] = useState(false);

  // Custom DoH server inputs
  const [customName, setCustomName] = useState("");
  const [customUrl, setCustomUrl] = useState("");
  const [customUrlError, setCustomUrlError] = useState(false);

  const [run, setRun] = useState<DnsRun | null>(null);
  const [resultsById, setResultsById] = useState<Record<string, ResolverBenchmarkResult>>({});
  const [runError, setRunError] = useState<"errorNoServers" | "errorNoCustomDomains" | null>(null);
  const [showOptions, setShowOptions] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const isRunning = run?.status === "running";
  useEffect(() => () => abortRef.current?.abort(), []);

  const selectedProviders = useMemo(
    () => allProviders.filter((p) => selectedIds.includes(p.id)),
    [allProviders, selectedIds]
  );

  const parsedCustomDomains = useMemo(
    () => parseCustomDomains(customDomainsText),
    [customDomainsText]
  );

  // A recommendation only applies to the configuration that produced it.
  const resetResults = useCallback(() => {
    setRun(null);
    setResultsById({});
    setRunError(null);
  }, []);

  const toggleProvider = useCallback(
    (id: string) => {
      resetResults();
      setSelectedIds((prev) =>
        prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
      );
    },
    [resetResults]
  );

  const applyPreset = useCallback(
    (preset: "recommended" | "all" | "privacy" | "security" | "cors") => {
      resetResults();
      if (preset === "recommended") {
        setSelectedIds(allProviders.filter((p) => p.defaultEnabled || p.isCustom).map((p) => p.id));
      } else if (preset === "all") {
        setSelectedIds(allProviders.map((p) => p.id));
      } else if (preset === "privacy") {
        setSelectedIds(
          allProviders
            .filter((p) => p.features.includes("privacy") || p.features.includes("nologs"))
            .map((p) => p.id)
        );
      } else if (preset === "security") {
        setSelectedIds(
          allProviders
            .filter((p) => p.features.includes("malware") || p.features.includes("adblock"))
            .map((p) => p.id)
        );
      } else if (preset === "cors") {
        setSelectedIds(allProviders.filter((p) => p.corsMode === "cors").map((p) => p.id));
      }
    },
    [allProviders, resetResults]
  );

  const handleAddCustomServer = useCallback(() => {
    const validatedUrl = validateCustomDohUrl(customUrl);
    if (!validatedUrl) {
      setCustomUrlError(true);
      return;
    }
    resetResults();
    setCustomUrlError(false);
    const hostname = new URL(validatedUrl).hostname;
    const id = `custom-${Date.now()}`;
    const newProvider: DnsProvider = {
      id,
      name: customName.trim() || hostname,
      operator: toolT.customLabel,
      ipv4Primary: "Custom DoH",
      ipv4Secondary: "—",
      ipv6Primary: "—",
      dohUrl: validatedUrl,
      protocol: validatedUrl.includes("/resolve") ? "json" : "wire",
      corsMode: "auto",
      features: [],
      defaultEnabled: true,
      isCustom: true,
    };
    setCustomProviders((prev) => [...prev, newProvider]);
    setSelectedIds((prev) => [...prev, id]);
    setCustomName("");
    setCustomUrl("");
  }, [customName, customUrl, toolT.customLabel, resetResults]);

  const handleRemoveCustomServer = useCallback(
    (id: string) => {
      resetResults();
      setCustomProviders((prev) => prev.filter((p) => p.id !== id));
      setSelectedIds((prev) => prev.filter((item) => item !== id));
    },
    [resetResults]
  );

  async function handleRun() {
    if (abortRef.current) return;
    if (!selectedProviders.length) return setRunError("errorNoServers");
    if (mode === "custom" && !parsedCustomDomains.length)
      return setRunError("errorNoCustomDomains");

    setRunError(null);
    setShowConfig(false);
    setShowOptions(false);
    setRemaining(null);
    const controller = new AbortController();
    abortRef.current = controller;
    const snapshot = { providers: selectedProviders, queries: queryCount };
    const props = { language, mode, record_type: recordType, queries: String(queryCount) };
    const results: ResolverBenchmarkResult[] = [];
    const started = performance.now();
    setResultsById({});
    setRun({ ...snapshot, status: "running" });
    trackEvent("DNS Test Start", props);

    try {
      for (const provider of selectedProviders) {
        // Each resolver needs fresh labels for the uncached mode.
        const domains = buildDomainList(mode, queryCount, parsedCustomDomains);
        const result = await benchmarkResolver(
          provider,
          domains,
          recordType,
          controller.signal,
          (partial) => setResultsById((prev) => ({ ...prev, [provider.id]: partial })),
          mode
        );
        if (controller.signal.aborted) break;
        results.push(result);
        const average = (performance.now() - started) / results.length;
        setRemaining(
          Math.max(1, Math.ceil((average * (selectedProviders.length - results.length)) / 1000))
        );
      }
      if (controller.signal.aborted) {
        setRun({ ...snapshot, status: "stopped" });
        trackEvent("DNS Test Stop", { ...props, reason: "cancelled" });
        return;
      }

      const ranks = dnsRanks(results);
      const winner = selectedProviders.find((provider) => ranks.get(provider.id) === 1);
      setRun({ ...snapshot, status: "complete" });
      trackEvent("DNS Test Complete", {
        ...props,
        outcome: winner ? "recommended" : "no_recommendation",
        android_available: winner?.privateDnsHostname ? "yes" : "no",
      });
    } catch {
      setRun({ ...snapshot, status: "error" });
      trackEvent("DNS Test Stop", { ...props, reason: "error" });
    } finally {
      abortRef.current = null;
    }
  }

  const results = Object.values(resultsById);
  const completed = results.filter((r) => r.status === "done" || r.status === "failed").length;
  const active = run?.providers[completed];
  const progress = run ? Math.round((completed / run.providers.length) * 100) : 0;
  const modeOptions: { label: string; value: DnsTestMode }[] = [
    { label: toolT.modePopular, value: "popular" },
    { label: toolT.modeUncached, value: "uncached" },
    { label: toolT.modeCustom, value: "custom" },
  ];

  const queryOptions = QUERY_COUNT_OPTIONS.map((q) => ({
    label: String(q),
    value: q,
  }));

  const recordTypeOptions: { label: string; value: DnsRecordType }[] = [
    { label: "A (IPv4)", value: "A" },
    { label: "AAAA (IPv6)", value: "AAAA" },
  ];

  return (
    <div className="space-y-5">
      <div className="rounded-xl border bg-muted/30 p-3 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2 sm:gap-4">
          <Button
            type="button"
            onClick={isRunning ? () => abortRef.current?.abort() : handleRun}
            variant={isRunning ? "destructive" : "default"}
            className="w-full sm:w-auto h-12 sm:h-10 text-base sm:text-sm"
          >
            {isRunning ? (
              <Square className="fill-current" />
            ) : run ? (
              <RotateCcw />
            ) : (
              <Play className="fill-current" />
            )}
            {isRunning ? toolT.stopTest : run ? toolT.runAgain : toolT.startTest}
          </Button>
          {!isRunning && (
            <>
              <Button
                type="button"
                variant="outline"
                aria-expanded={showOptions}
                className="flex-1 sm:flex-none h-11 sm:h-10 px-2"
                onClick={() => {
                  setShowOptions(!showOptions);
                  setShowConfig(false);
                }}
              >
                <SlidersHorizontal />
                {toolT.options}
              </Button>
              <Button
                type="button"
                variant="outline"
                aria-expanded={showConfig}
                className="flex-1 sm:flex-none h-11 sm:h-10 px-2"
                onClick={() => {
                  setShowConfig(!showConfig);
                  setShowOptions(false);
                }}
              >
                {fill(toolT.serversButton, {
                  selected: selectedIds.length,
                  total: allProviders.length,
                })}
              </Button>
              <span className="text-sm text-muted-foreground">
                {fill(toolT.readySummary, { count: selectedIds.length, queries: queryCount })}
              </span>
            </>
          )}
        </div>
        {showOptions && (
          <div className="flex flex-col sm:flex-row sm:flex-wrap gap-3 sm:gap-6 border-t pt-3">
            <div className="grid gap-1 text-sm">
              {toolT.modeLabel}
              <SegmentedControl
                options={modeOptions}
                value={mode}
                onChange={(v) => {
                  resetResults();
                  setMode(v);
                }}
                className="w-full [&_button]:min-h-10 [&_button]:flex-1 [&_button]:px-1.5"
              />
            </div>
            <div className="grid gap-1 text-sm">
              {toolT.queriesLabel}
              <SegmentedControl
                options={queryOptions}
                value={queryCount}
                onChange={(v) => {
                  resetResults();
                  setQueryCount(v);
                }}
                className="w-full [&_button]:min-h-10 [&_button]:flex-1"
              />
            </div>
            <div className="grid gap-1 text-sm">
              {toolT.recordTypeLabel}
              <SegmentedControl
                options={recordTypeOptions}
                value={recordType}
                onChange={(v) => {
                  resetResults();
                  setRecordType(v);
                }}
                className="w-full [&_button]:min-h-10 [&_button]:flex-1"
              />
            </div>
          </div>
        )}
        {/* Custom domains input */}
        {mode === "custom" && (
          <div className="pt-2 border-t border-border/60 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="custom-dns-domains" className="text-xs font-medium text-foreground">
                {toolT.customDomainsLabel}
              </label>
              <span className="text-xs text-muted-foreground">
                {fill(toolT.customDomainsCount, {
                  count: parsedCustomDomains.length,
                })}
              </span>
            </div>
            <Input
              dir="ltr"
              id="custom-dns-domains"
              value={customDomainsText}
              onChange={(e) => {
                resetResults();
                setCustomDomainsText(e.target.value);
              }}
              disabled={isRunning}
              placeholder={toolT.customDomainsPlaceholder}
              className="font-mono text-sm bg-background"
            />
          </div>
        )}

        {/* Collapsible Server Configuration */}
        {showConfig && (
          <div className="pt-3 border-t border-border space-y-4">
            <div className="flex flex-col sm:flex-row flex-wrap items-start sm:items-center gap-2">
              <span className="text-xs font-medium text-muted-foreground">
                {toolT.presetsLabel}
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-10 text-xs"
                  onClick={() => applyPreset("recommended")}
                >
                  {toolT.presetRecommended}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-10 text-xs"
                  onClick={() => applyPreset("all")}
                >
                  {toolT.presetAll}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-10 text-xs"
                  onClick={() => applyPreset("privacy")}
                >
                  {toolT.presetPrivacy}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-10 text-xs"
                  onClick={() => applyPreset("security")}
                >
                  {toolT.presetSecurity}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-10 text-xs"
                  onClick={() => applyPreset("cors")}
                >
                  {toolT.presetCors}
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
              {allProviders.map((provider) => {
                const checked = selectedIds.includes(provider.id);
                return (
                  <label
                    key={provider.id}
                    className={`flex items-start gap-2.5 rounded-md border p-2.5 text-sm cursor-pointer transition-colors ${
                      checked
                        ? "border-primary/40 bg-background"
                        : "border-border/70 bg-muted/20 text-muted-foreground"
                    }`}
                  >
                    <Checkbox
                      checked={checked}
                      onCheckedChange={() => toggleProvider(provider.id)}
                      className="mt-0.5"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-medium text-foreground truncate">
                          {provider.name}
                        </span>
                        {provider.isCustom && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              handleRemoveCustomServer(provider.id);
                            }}
                            className="text-muted-foreground hover:text-destructive p-0.5"
                            aria-label={toolT.remove}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <div className="font-mono text-xs text-muted-foreground truncate">
                        {provider.isCustom ? (
                          toolT.customLabel
                        ) : (
                          <bdi dir="ltr">{provider.ipv4Primary}</bdi>
                        )}
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>

            {/* Add Custom DoH Server */}
            <div className="rounded-md border border-border bg-background p-3 space-y-2">
              <div className="text-xs font-medium">{toolT.addCustomDohTitle}</div>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <Input
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder={toolT.customDohNamePlaceholder}
                  className="sm:w-48 text-sm"
                />
                <Input
                  dir="ltr"
                  value={customUrl}
                  onChange={(e) => {
                    setCustomUrl(e.target.value);
                    if (customUrlError) setCustomUrlError(false);
                  }}
                  placeholder={toolT.customDohUrlPlaceholder}
                  className="flex-1 font-mono text-sm"
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleAddCustomServer}
                  className="gap-1 shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {toolT.addServer}
                </Button>
              </div>
              {customUrlError && (
                <p className="text-xs text-destructive">{toolT.customDohInvalid}</p>
              )}
            </div>
          </div>
        )}

        {runError && (
          <p role="alert" className="text-sm text-destructive font-medium">
            {toolT[runError]}
          </p>
        )}
      </div>

      {isRunning && run && (
        <div className="space-y-2" role="status">
          <div className="flex items-center justify-between gap-2 text-sm">
            <span className="font-medium break-all">
              {active ? fill(toolT.testingServer, { server: active.name }) : toolT.preparingTest}
            </span>
            <span dir="ltr" className="font-mono text-xs whitespace-nowrap">
              {completed} / {run.providers.length} ({progress}%)
            </span>
          </div>
          <div
            role="progressbar"
            aria-label={toolT.startTest}
            aria-valuenow={progress}
            className="h-2 w-full rounded-full bg-muted overflow-hidden"
          >
            <div
              className="h-full bg-primary transition-all duration-300"
              style={{ width: progress + "%" }}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            {remaining ? fill(toolT.remaining, { seconds: remaining }) : toolT.estimating}
          </p>
        </div>
      )}

      <DnsResults
        key={run?.status === "running" ? "testing" : "results"}
        run={run}
        resultsById={resultsById}
        completed={completed}
        selected={selectedProviders}
        labels={toolT}
        language={language}
      />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-muted-foreground">
        <div className="rounded-lg border p-3 flex items-start gap-2.5">
          <Globe className="h-4 w-4 shrink-0 text-primary mt-0.5" />
          <p className="leading-relaxed">{toolT.methodologyNote}</p>
        </div>
        <div className="rounded-lg border p-3 flex items-start gap-2.5">
          <Shield className="h-4 w-4 shrink-0 text-primary mt-0.5" />
          <p className="leading-relaxed">{toolT.privacyNote}</p>
        </div>
      </div>
    </div>
  );
}
