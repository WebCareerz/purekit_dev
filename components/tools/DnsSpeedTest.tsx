"use client";

import { Fragment, useCallback, useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  Globe,
  Play,
  Plus,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  Square,
  Trash2,
  Trophy,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import CopyButton from "./CopyButton";
import {
  DNS_PROVIDERS,
  benchmarkResolver,
  buildDomainList,
  formatResultsAsCsv,
  formatResultsAsMarkdown,
  parseCustomDomains,
  validateCustomDohUrl,
  type DnsProvider,
  type DnsProviderFeature,
  type DnsRecordType,
  type DnsTestMode,
  type ResolverBenchmarkResult,
} from "@/lib/dns-speed-test";

interface DnsSpeedTestProps {
  t: Record<string, unknown>;
}

type SortKey = "median" | "avg" | "min" | "max" | "jitter" | "reliability";

const QUERY_COUNT_OPTIONS = [5, 10, 20] as const;

function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    String(vars[key] ?? `{${key}}`)
  );
}

function latencyColorClass(ms: number): string {
  if (ms < 30) return "text-emerald-700 dark:text-emerald-400";
  if (ms < 75) return "text-sky-700 dark:text-sky-400";
  if (ms < 150) return "text-amber-700 dark:text-amber-400";
  return "text-red-700 dark:text-red-400";
}

function latencyBarClass(ms: number): string {
  if (ms < 30) return "bg-emerald-500";
  if (ms < 75) return "bg-sky-500";
  if (ms < 150) return "bg-amber-500";
  return "bg-red-500";
}

function speedTierKey(ms: number): "tierFast" | "tierGood" | "tierFair" | "tierSlow" {
  if (ms < 30) return "tierFast";
  if (ms < 75) return "tierGood";
  if (ms < 150) return "tierFair";
  return "tierSlow";
}

function speedTierBadgeClass(ms: number): string {
  if (ms < 30) return "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-400";
  if (ms < 75) return "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-400";
  if (ms < 150) return "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-400";
  return "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-400";
}

const FEATURE_LABEL_KEYS: Record<DnsProviderFeature, string> = {
  unfiltered: "tagUnfiltered",
  privacy: "tagPrivacy",
  malware: "tagMalware",
  adblock: "tagAdblock",
  dnssec: "tagDnssec",
  nologs: "tagNoLogs",
  eu: "tagEu",
  apac: "tagApac",
};

function QuickCopyChip({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!value || value === "—" || value === "DoH / DoT") return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  const copyable = Boolean(value && value !== "—" && value !== "DoH / DoT");

  return (
    <button
      type="button"
      onClick={handleCopy}
      disabled={!copyable}
      title={copyable ? value : undefined}
      className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1 text-xs transition-colors hover:bg-accent disabled:cursor-default disabled:hover:bg-background max-w-full"
    >
      <span className="text-muted-foreground shrink-0">{label}:</span>
      <code className="font-mono font-medium truncate max-w-[200px] sm:max-w-[260px]">
        {value}
      </code>
      {copyable &&
        (copied ? (
          <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
        ) : (
          <Copy className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
        ))}
    </button>
  );
}

export default function DnsSpeedTest({ t }: DnsSpeedTestProps) {
  const common = t.common as Record<string, string>;
  const toolT = (t.tools as Record<string, Record<string, string>>)[
    "dns-speed-test"
  ];

  const [customProviders, setCustomProviders] = useState<DnsProvider[]>([]);
  const allProviders = useMemo(
    () => [...DNS_PROVIDERS, ...customProviders],
    [customProviders]
  );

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
  const [customUrlError, setCustomUrlError] = useState<string | null>(null);

  // Benchmark execution state
  const [isRunning, setIsRunning] = useState(false);
  const [hasRun, setHasRun] = useState(false);
  const [activeProviderName, setActiveProviderName] = useState<string>("");
  const [completedServerCount, setCompletedServerCount] = useState(0);
  const [totalServerCount, setTotalServerCount] = useState(0);
  const [resultsById, setResultsById] = useState<
    Record<string, ResolverBenchmarkResult>
  >({});
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>("median");
  const [sortAsc, setSortAsc] = useState(true);
  const [runError, setRunError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  const selectedProviders = useMemo(
    () => allProviders.filter((p) => selectedIds.includes(p.id)),
    [allProviders, selectedIds]
  );

  const parsedCustomDomains = useMemo(
    () => parseCustomDomains(customDomainsText),
    [customDomainsText]
  );

  const toggleProvider = useCallback((id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }, []);

  const applyPreset = useCallback(
    (preset: "recommended" | "all" | "privacy" | "security" | "cors") => {
      if (preset === "recommended") {
        setSelectedIds(
          allProviders.filter((p) => p.defaultEnabled || p.isCustom).map((p) => p.id)
        );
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
        setSelectedIds(
          allProviders.filter((p) => p.corsMode === "cors").map((p) => p.id)
        );
      }
    },
    [allProviders]
  );

  const handleAddCustomServer = useCallback(() => {
    const validatedUrl = validateCustomDohUrl(customUrl);
    if (!validatedUrl) {
      setCustomUrlError(toolT.customDohInvalid);
      return;
    }
    setCustomUrlError(null);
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
  }, [customName, customUrl, toolT.customDohInvalid, toolT.customLabel]);

  const handleRemoveCustomServer = useCallback((id: string) => {
    setCustomProviders((prev) => prev.filter((p) => p.id !== id));
    setSelectedIds((prev) => prev.filter((item) => item !== id));
    setResultsById((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }, []);

  const handleStop = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const handleRun = useCallback(async () => {
    if (isRunning) return;
    if (selectedProviders.length === 0) {
      setRunError(toolT.errorNoServers);
      return;
    }
    if (mode === "custom" && parsedCustomDomains.length === 0) {
      setRunError(toolT.errorNoCustomDomains);
      return;
    }

    setRunError(null);
    setShowConfig(false);
    setExpandedId(null);

    const controller = new AbortController();
    abortRef.current = controller;

    const domains = buildDomainList(mode, queryCount, parsedCustomDomains);
    const initialResults: Record<string, ResolverBenchmarkResult> = {};
    for (const p of selectedProviders) {
      initialResults[p.id] = {
        providerId: p.id,
        status: "idle",
        verified: p.corsMode !== "no-cors",
        warmupMs: null,
        samples: [],
        completedQueries: 0,
        totalQueries: domains.length,
        successCount: 0,
        minMs: null,
        medianMs: null,
        avgMs: null,
        maxMs: null,
        jitterMs: null,
        reliabilityPct: 0,
      };
    }

    setResultsById(initialResults);
    setCompletedServerCount(0);
    setTotalServerCount(selectedProviders.length);
    setHasRun(true);
    setIsRunning(true);

    try {
      for (let i = 0; i < selectedProviders.length; i++) {
        if (controller.signal.aborted) break;
        const provider = selectedProviders[i];
        setActiveProviderName(provider.name);

        // For uncached mode, generate fresh random subdomains per resolver so
        // no two resolvers accidentally share a query label.
        const resolverDomains =
          mode === "uncached"
            ? buildDomainList("uncached", queryCount, [])
            : domains;

        await benchmarkResolver(
          provider,
          resolverDomains,
          recordType,
          controller.signal,
          (partial) => {
            setResultsById((prev) => ({
              ...prev,
              [provider.id]: partial,
            }));
          }
        );

        setCompletedServerCount(i + 1);
      }
    } finally {
      setIsRunning(false);
      setActiveProviderName("");
      abortRef.current = null;
    }
  }, [
    isRunning,
    mode,
    parsedCustomDomains,
    queryCount,
    recordType,
    selectedProviders,
    toolT.errorNoCustomDomains,
    toolT.errorNoServers,
  ]);

  const handleSort = useCallback(
    (key: SortKey) => {
      if (sortKey === key) {
        setSortAsc((prev) => !prev);
      } else {
        setSortKey(key);
        setSortAsc(key !== "reliability");
      }
    },
    [sortKey]
  );

  // Build sorted display rows
  const displayRows = useMemo(() => {
    const providerList = hasRun
      ? allProviders.filter((p) => p.id in resultsById)
      : selectedProviders;

    const rows = providerList.map((provider) => ({
      provider,
      result: resultsById[provider.id] ?? null,
    }));

    if (!hasRun) return rows;

    const getVal = (r: ResolverBenchmarkResult | null): number | null => {
      if (!r) return null;
      switch (sortKey) {
        case "median":
          return r.medianMs;
        case "avg":
          return r.avgMs;
        case "min":
          return r.minMs;
        case "max":
          return r.maxMs;
        case "jitter":
          return r.jitterMs;
        case "reliability":
          return r.status === "idle" || r.status === "warming"
            ? null
            : r.reliabilityPct;
      }
    };

    const statusPriority = (r: ResolverBenchmarkResult | null): number => {
      if (!r) return 3;
      if (r.medianMs !== null) return 0;
      if (r.status === "running" || r.status === "warming") return 1;
      if (r.status === "idle") return 2;
      return 3;
    };

    return [...rows].sort((a, b) => {
      const pa = statusPriority(a.result);
      const pb = statusPriority(b.result);
      if (pa !== pb) return pa - pb;

      const va = getVal(a.result);
      const vb = getVal(b.result);
      if (va === null && vb === null) return 0;
      if (va === null) return 1;
      if (vb === null) return -1;
      return sortAsc ? va - vb : vb - va;
    });
  }, [allProviders, hasRun, resultsById, selectedProviders, sortAsc, sortKey]);

  const rankedSuccessRows = useMemo(() => {
    return displayRows
      .filter(
        (
          row
        ): row is {
          provider: DnsProvider;
          result: ResolverBenchmarkResult & { medianMs: number };
        } => row.result !== null && row.result.medianMs !== null
      )
      .sort((a, b) => a.result.medianMs - b.result.medianMs);
  }, [displayRows]);

  const fastestRow = rankedSuccessRows[0] ?? null;
  const runnerUpRow = rankedSuccessRows[1] ?? null;

  const maxMedianForBar = useMemo(() => {
    const maxVal = rankedSuccessRows.reduce(
      (max, row) => Math.max(max, row.result.medianMs),
      0
    );
    return Math.max(maxVal, 50);
  }, [rankedSuccessRows]);

  const exportRows = useMemo(
    () =>
      displayRows
        .filter(
          (
            row
          ): row is {
            provider: DnsProvider;
            result: ResolverBenchmarkResult;
          } => row.result !== null
        ),
    [displayRows]
  );

  const markdownSummary = useMemo(
    () => (exportRows.length > 0 ? formatResultsAsMarkdown(exportRows) : ""),
    [exportRows]
  );

  const handleDownloadCsv = useCallback(() => {
    if (exportRows.length === 0) return;
    const csv = formatResultsAsCsv(exportRows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dns-speed-test-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }, [exportRows]);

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

  const progressPct =
    totalServerCount > 0
      ? Math.min(100, Math.round((completedServerCount / totalServerCount) * 100))
      : 0;

  return (
    <div className="space-y-5">
      {/* Control Toolbar */}
      <div className="rounded-lg border border-border bg-muted/30 p-3 sm:p-4 space-y-3">
        <div className="flex flex-col sm:flex-row flex-wrap items-start sm:items-center gap-3">
          {isRunning ? (
            <Button
              onClick={handleStop}
              variant="destructive"
              size="sm"
              className="gap-1.5"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              {toolT.stopTest}
            </Button>
          ) : (
            <Button onClick={handleRun} size="sm" className="gap-1.5">
              {hasRun ? (
                <RotateCcw className="h-3.5 w-3.5" />
              ) : (
                <Play className="h-3.5 w-3.5 fill-current" />
              )}
              {hasRun ? toolT.runAgain : toolT.startTest}
            </Button>
          )}

          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">{toolT.modeLabel}</span>
            <SegmentedControl
              options={modeOptions}
              value={mode}
              onChange={(v) => !isRunning && setMode(v)}
              size="sm"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">{toolT.queriesLabel}</span>
            <SegmentedControl
              options={queryOptions}
              value={queryCount}
              onChange={(v) => !isRunning && setQueryCount(v)}
              size="sm"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">{toolT.recordTypeLabel}</span>
            <SegmentedControl
              options={recordTypeOptions}
              value={recordType}
              onChange={(v) => !isRunning && setRecordType(v)}
              size="sm"
            />
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isRunning}
            onClick={() => setShowConfig((prev) => !prev)}
            className="gap-1.5"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            {fill(toolT.serversButton, {
              selected: selectedIds.length,
              total: allProviders.length,
            })}
          </Button>
        </div>

        {/* Custom domains input */}
        {mode === "custom" && (
          <div className="pt-2 border-t border-border/60 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="custom-dns-domains"
                className="text-xs font-medium text-foreground"
              >
                {toolT.customDomainsLabel}
              </label>
              <span className="text-xs text-muted-foreground">
                {fill(toolT.customDomainsCount, {
                  count: parsedCustomDomains.length,
                })}
              </span>
            </div>
            <Input
              id="custom-dns-domains"
              value={customDomainsText}
              onChange={(e) => setCustomDomainsText(e.target.value)}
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
                  className="h-7 text-xs"
                  onClick={() => applyPreset("recommended")}
                >
                  {toolT.presetRecommended}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => applyPreset("all")}
                >
                  {toolT.presetAll}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => applyPreset("privacy")}
                >
                  {toolT.presetPrivacy}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => applyPreset("security")}
                >
                  {toolT.presetSecurity}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs"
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
                            aria-label={common.remove}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <div className="font-mono text-xs text-muted-foreground truncate">
                        {provider.ipv4Primary}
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
                  value={customUrl}
                  onChange={(e) => {
                    setCustomUrl(e.target.value);
                    if (customUrlError) setCustomUrlError(null);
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
                <p className="text-xs text-destructive">{customUrlError}</p>
              )}
            </div>
          </div>
        )}

        {runError && (
          <p className="text-sm text-destructive font-medium">{runError}</p>
        )}
      </div>

      {/* Live Progress Bar */}
      {isRunning && (
        <div className="rounded-lg border border-border bg-card p-3.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="flex items-center gap-2 font-medium">
              <Zap className="h-4 w-4 text-primary animate-pulse" />
              {activeProviderName
                ? fill(toolT.testingServer, { server: activeProviderName })
                : toolT.preparingTest}
            </span>
            <span className="font-mono text-xs text-muted-foreground">
              {completedServerCount} / {totalServerCount} ({progressPct}%)
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
            <div
              className="h-full bg-primary transition-all duration-300"
              style={{ width: `${Math.max(progressPct, 4)}%` }}
            />
          </div>
        </div>
      )}

      {/* Fastest DNS Winner Summary Card */}
      {fastestRow && (
        <div className="rounded-lg border border-primary/30 bg-primary/[0.03] p-4 sm:p-5 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Trophy className="h-5 w-5" />
              </div>
              <div className="space-y-0.5">
                <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  {isRunning ? toolT.fastestSoFar : toolT.fastestServer}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xl font-bold tracking-tight">
                    {fastestRow.provider.name}
                  </span>
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${speedTierBadgeClass(
                      fastestRow.result.medianMs
                    )}`}
                  >
                    {toolT[speedTierKey(fastestRow.result.medianMs)]}
                  </span>
                </div>
                {runnerUpRow &&
                  runnerUpRow.result.medianMs > fastestRow.result.medianMs && (
                    <p className="text-xs text-muted-foreground">
                      {fill(toolT.fasterThanRunnerUp, {
                        pct: Math.round(
                          ((runnerUpRow.result.medianMs -
                            fastestRow.result.medianMs) /
                            runnerUpRow.result.medianMs) *
                            100
                        ),
                        runnerUp: runnerUpRow.provider.name,
                        ms: runnerUpRow.result.medianMs.toFixed(1),
                      })}
                    </p>
                  )}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-left md:text-right">
              <div>
                <div className="text-xs text-muted-foreground">
                  {toolT.colMedian}
                </div>
                <div
                  className={`text-lg font-bold font-mono ${latencyColorClass(
                    fastestRow.result.medianMs
                  )}`}
                >
                  {fastestRow.result.medianMs.toFixed(1)} ms
                </div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">
                  {toolT.colMin}
                </div>
                <div className="text-lg font-semibold font-mono">
                  {fastestRow.result.minMs?.toFixed(1) ?? "—"} ms
                </div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">
                  {toolT.colJitter}
                </div>
                <div className="text-lg font-semibold font-mono">
                  {fastestRow.result.jitterMs?.toFixed(1) ?? "—"} ms
                </div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">
                  {toolT.colReliability}
                </div>
                <div className="text-lg font-semibold font-mono">
                  {fastestRow.result.reliabilityPct}%
                </div>
              </div>
            </div>
          </div>

          {/* Quick-copy addresses for the fastest resolver */}
          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-border/60">
            <QuickCopyChip
              label={toolT.ipv4Primary}
              value={fastestRow.provider.ipv4Primary}
            />
            {fastestRow.provider.ipv4Secondary !== "—" && (
              <QuickCopyChip
                label={toolT.ipv4Secondary}
                value={fastestRow.provider.ipv4Secondary}
              />
            )}
            {fastestRow.provider.ipv6Primary !== "—" && (
              <QuickCopyChip
                label="IPv6"
                value={fastestRow.provider.ipv6Primary}
              />
            )}
            <QuickCopyChip label="DoH" value={fastestRow.provider.dohUrl} />
          </div>
        </div>
      )}

      {/* Results Leaderboard Header & Export Actions */}
      <div className="flex flex-col sm:flex-row flex-wrap items-start sm:items-center justify-between gap-2">
        <div className="text-sm text-muted-foreground">
          {hasRun
            ? fill(toolT.resultsSummary, {
                tested: completedServerCount,
                total: totalServerCount,
                queries: queryCount,
              })
            : fill(toolT.readySummary, {
                count: selectedProviders.length,
                queries: queryCount,
              })}
        </div>

        {hasRun && !isRunning && exportRows.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <CopyButton
              text={markdownSummary}
              copyLabel={toolT.copyResults}
              copiedLabel={common.copied}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDownloadCsv}
              className="gap-1.5"
            >
              <Download className="h-3.5 w-3.5" />
              {toolT.exportCsv}
            </Button>
          </div>
        )}
      </div>

      {/* Results Table */}
      <div className="border border-border rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                <th className="px-3 py-2.5 text-left font-medium w-12">
                  {toolT.colRank}
                </th>
                <th className="px-3 py-2.5 text-left font-medium">
                  {toolT.colServer}
                </th>
                <th className="px-3 py-2.5 text-left font-medium min-w-[180px]">
                  <button
                    type="button"
                    onClick={() => handleSort("median")}
                    className="inline-flex items-center gap-1 hover:text-foreground font-medium"
                  >
                    {toolT.colMedian}
                    {sortKey === "median" && (
                      <span>{sortAsc ? "↑" : "↓"}</span>
                    )}
                  </button>
                </th>
                <th className="px-3 py-2.5 text-right font-medium whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort("min")}
                    className="inline-flex items-center gap-1 hover:text-foreground font-medium"
                  >
                    {toolT.colMin}
                    {sortKey === "min" && <span>{sortAsc ? "↑" : "↓"}</span>}
                  </button>
                </th>
                <th className="px-3 py-2.5 text-right font-medium whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort("avg")}
                    className="inline-flex items-center gap-1 hover:text-foreground font-medium"
                  >
                    {toolT.colAvg}
                    {sortKey === "avg" && <span>{sortAsc ? "↑" : "↓"}</span>}
                  </button>
                </th>
                <th className="px-3 py-2.5 text-right font-medium whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort("max")}
                    className="inline-flex items-center gap-1 hover:text-foreground font-medium"
                  >
                    {toolT.colMax}
                    {sortKey === "max" && <span>{sortAsc ? "↑" : "↓"}</span>}
                  </button>
                </th>
                <th className="px-3 py-2.5 text-right font-medium whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort("jitter")}
                    className="inline-flex items-center gap-1 hover:text-foreground font-medium"
                  >
                    {toolT.colJitter}
                    {sortKey === "jitter" && <span>{sortAsc ? "↑" : "↓"}</span>}
                  </button>
                </th>
                <th className="px-3 py-2.5 text-right font-medium whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort("reliability")}
                    className="inline-flex items-center gap-1 hover:text-foreground font-medium"
                  >
                    {toolT.colReliability}
                    {sortKey === "reliability" && (
                      <span>{sortAsc ? "↑" : "↓"}</span>
                    )}
                  </button>
                </th>
                <th className="px-2 py-2.5 w-8" aria-label={toolT.details} />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {displayRows.map(({ provider, result }) => {
                const rankIndex = rankedSuccessRows.findIndex(
                  (r) => r.provider.id === provider.id
                );
                const rank = rankIndex >= 0 ? rankIndex + 1 : null;
                const isExpanded = expandedId === provider.id;
                const hasDetails = Boolean(
                  result && (result.samples.length > 0 || result.status === "failed")
                );

                return (
                  <Fragment key={provider.id}>
                    <tr
                      onClick={() =>
                        hasDetails &&
                        setExpandedId(isExpanded ? null : provider.id)
                      }
                      className={`transition-colors ${
                        hasDetails ? "cursor-pointer" : ""
                      } ${
                        rank === 1 && !isRunning
                          ? "bg-primary/[0.03] hover:bg-primary/[0.05]"
                          : "hover:bg-muted/30"
                      }`}
                    >
                      {/* Rank */}
                      <td className="px-3 py-3 whitespace-nowrap w-12 font-mono text-xs text-muted-foreground">
                        {rank !== null ? (
                          <span
                            className={`inline-flex h-6 w-6 items-center justify-center rounded-full font-semibold ${
                              rank === 1
                                ? "bg-primary text-primary-foreground"
                                : "bg-muted text-foreground"
                            }`}
                          >
                            {rank}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>

                      {/* Server info */}
                      <td className="px-3 py-3 max-w-[200px] sm:max-w-none">
                        <div className="flex flex-col gap-0.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-medium text-foreground truncate">
                              {provider.name}
                            </span>
                            {provider.features.slice(0, 2).map((feat) => (
                              <Badge
                                key={feat}
                                variant="secondary"
                                className="text-[10px] px-1.5 py-0 h-4 font-normal hidden sm:inline-flex"
                              >
                                {toolT[FEATURE_LABEL_KEYS[feat]]}
                              </Badge>
                            ))}
                          </div>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground font-mono truncate">
                            <span>{provider.ipv4Primary}</span>
                            {provider.corsMode === "no-cors" && (
                              <span
                                className="font-sans text-[11px] text-muted-foreground/80"
                                title={toolT.noCorsHint}
                              >
                                · {toolT.timingOnly}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Median + latency bar */}
                      <td className="px-3 py-3 min-w-[180px]">
                        {result && result.medianMs !== null ? (
                          <div className="space-y-1">
                            <div className="flex items-baseline justify-between gap-2">
                              <span
                                className={`font-mono font-semibold ${latencyColorClass(
                                  result.medianMs
                                )}`}
                              >
                                {result.medianMs.toFixed(1)} ms
                              </span>
                              {result.status === "running" && (
                                <span className="text-[11px] text-muted-foreground font-mono">
                                  {result.completedQueries}/{result.totalQueries}
                                </span>
                              )}
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${latencyBarClass(
                                  result.medianMs
                                )}`}
                                style={{
                                  width: `${Math.max(
                                    6,
                                    Math.min(
                                      100,
                                      Math.round(
                                        (result.medianMs / maxMedianForBar) * 100
                                      )
                                    )
                                  )}%`,
                                }}
                              />
                            </div>
                          </div>
                        ) : result?.status === "warming" ? (
                          <span className="text-xs text-muted-foreground animate-pulse">
                            {toolT.statusWarming}
                          </span>
                        ) : result?.status === "running" ? (
                          <span className="text-xs text-muted-foreground animate-pulse">
                            {toolT.statusTesting}
                          </span>
                        ) : result?.status === "failed" ? (
                          <span className="text-xs text-destructive font-medium">
                            {result.errorMessage === "timeout"
                              ? toolT.statusTimeout
                              : toolT.statusUnreachable}
                          </span>
                        ) : result?.status === "aborted" ? (
                          <span className="text-xs text-muted-foreground">
                            {toolT.statusStopped}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            {hasRun ? toolT.statusQueued : toolT.statusReady}
                          </span>
                        )}
                      </td>

                      {/* Min */}
                      <td className="px-3 py-3 text-right font-mono text-xs whitespace-nowrap text-muted-foreground">
                        {result?.minMs !== null && result?.minMs !== undefined
                          ? `${result.minMs.toFixed(1)}`
                          : "—"}
                      </td>

                      {/* Avg */}
                      <td className="px-3 py-3 text-right font-mono text-xs whitespace-nowrap">
                        {result?.avgMs !== null && result?.avgMs !== undefined
                          ? `${result.avgMs.toFixed(1)}`
                          : "—"}
                      </td>

                      {/* Max */}
                      <td className="px-3 py-3 text-right font-mono text-xs whitespace-nowrap text-muted-foreground">
                        {result?.maxMs !== null && result?.maxMs !== undefined
                          ? `${result.maxMs.toFixed(1)}`
                          : "—"}
                      </td>

                      {/* Jitter */}
                      <td className="px-3 py-3 text-right font-mono text-xs whitespace-nowrap text-muted-foreground">
                        {result?.jitterMs !== null &&
                        result?.jitterMs !== undefined
                          ? `${result.jitterMs.toFixed(1)}`
                          : "—"}
                      </td>

                      {/* Reliability */}
                      <td className="px-3 py-3 text-right font-mono text-xs whitespace-nowrap">
                        {result && result.completedQueries > 0 ? (
                          <span
                            className={
                              result.reliabilityPct === 100
                                ? "text-emerald-700 dark:text-emerald-400"
                                : result.reliabilityPct > 0
                                  ? "text-amber-700 dark:text-amber-400"
                                  : "text-destructive"
                            }
                          >
                            {result.successCount}/{result.totalQueries}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>

                      {/* Expand caret */}
                      <td className="px-2 py-3 w-8 text-muted-foreground">
                        {hasDetails &&
                          (isExpanded ? (
                            <ChevronDown className="h-4 w-4" />
                          ) : (
                            <ChevronRight className="h-4 w-4" />
                          ))}
                      </td>
                    </tr>

                    {/* Expanded Detail Drawer */}
                    {isExpanded && result && (
                      <tr>
                        <td
                          colSpan={9}
                          className="bg-muted/20 px-4 py-3 space-y-3"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <QuickCopyChip
                              label={toolT.ipv4Primary}
                              value={provider.ipv4Primary}
                            />
                            {provider.ipv4Secondary !== "—" && (
                              <QuickCopyChip
                                label={toolT.ipv4Secondary}
                                value={provider.ipv4Secondary}
                              />
                            )}
                            {provider.ipv6Primary !== "—" && (
                              <QuickCopyChip
                                label="IPv6"
                                value={provider.ipv6Primary}
                              />
                            )}
                            <QuickCopyChip label="DoH" value={provider.dohUrl} />
                            {result.warmupMs !== null && (
                              <Badge
                                variant="outline"
                                className="text-xs font-mono"
                              >
                                {fill(toolT.warmupLabel, {
                                  ms: result.warmupMs.toFixed(1),
                                })}
                              </Badge>
                            )}
                          </div>

                          {result.samples.length > 0 && (
                            <div className="overflow-x-auto rounded-md border border-border bg-background">
                              <table className="w-full text-xs border-collapse">
                                <thead>
                                  <tr className="border-b border-border bg-muted/30 text-muted-foreground">
                                    <th className="px-3 py-1.5 text-left font-medium">
                                      {toolT.detailDomain}
                                    </th>
                                    <th className="px-3 py-1.5 text-right font-medium">
                                      {toolT.detailLatency}
                                    </th>
                                    <th className="px-3 py-1.5 text-left font-medium">
                                      {toolT.detailStatus}
                                    </th>
                                    <th className="px-3 py-1.5 text-left font-medium">
                                      {toolT.detailAnswer}
                                    </th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-border/60">
                                  {result.samples.map((sample, idx) => (
                                    <tr key={`${sample.domain}-${idx}`}>
                                      <td className="px-3 py-1.5 font-mono max-w-[200px] sm:max-w-none truncate">
                                        {sample.domain}
                                      </td>
                                      <td className="px-3 py-1.5 text-right font-mono whitespace-nowrap">
                                        {sample.latencyMs !== null
                                          ? `${sample.latencyMs.toFixed(1)} ms`
                                          : "—"}
                                      </td>
                                      <td className="px-3 py-1.5 font-mono whitespace-nowrap">
                                        {sample.ok
                                          ? sample.verified
                                            ? sample.rcodeName ?? "NOERROR"
                                            : toolT.timingOnly
                                          : sample.error === "timeout"
                                            ? toolT.statusTimeout
                                            : toolT.statusUnreachable}
                                      </td>
                                      <td className="px-3 py-1.5 font-mono text-muted-foreground max-w-[200px] sm:max-w-none truncate">
                                        {sample.answers &&
                                        sample.answers.length > 0
                                          ? sample.answers.slice(0, 3).join(", ")
                                          : sample.ok && !sample.verified
                                            ? toolT.opaqueAnswerNote
                                            : "—"}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Methodology & Privacy Transparency Note */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-muted-foreground">
        <div className="rounded-lg border border-border p-3 flex items-start gap-2.5">
          <Globe className="h-4 w-4 shrink-0 text-primary mt-0.5" />
          <p className="leading-relaxed">{toolT.methodologyNote}</p>
        </div>
        <div className="rounded-lg border border-border p-3 flex items-start gap-2.5">
          <Shield className="h-4 w-4 shrink-0 text-primary mt-0.5" />
          <p className="leading-relaxed">{toolT.privacyNote}</p>
        </div>
      </div>
    </div>
  );
}
