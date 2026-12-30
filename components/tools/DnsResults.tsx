"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Copy, Download, Smartphone, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trackEvent, trackTool } from "@/lib/analytics";
import {
  MIN_DNS_SUCCESS_PCT,
  dnsRanks,
  formatResultsAsCsv,
  formatResultsAsMarkdown,
  type DnsProvider,
  type ResolverBenchmarkResult,
} from "@/lib/dns-speed-test";

export type DnsLabels = Omit<
  (typeof import("@/i18n/en.json"))["tools"]["dns-speed-test"],
  "metaTitle" | "metaDescription" | "keywords" | "features" | "howToUse" | "understanding"
>;
export type DnsRun = {
  status: "running" | "stopped" | "complete" | "error";
  providers: DnsProvider[];
  queries: number;
};
type Language = "en" | "ar";
type TextProps = { labels: DnsLabels; language: Language };
type CopyKind = "android_hostname" | "ipv4_primary" | "ipv4_secondary" | "ipv6" | "doh" | "summary";
type Row = { provider: DnsProvider; result: ResolverBenchmarkResult; rank?: number };

export function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(vars[key] ?? `{${key}}`));
}

export function DnsCopy({
  value,
  kind,
  label,
  labels,
  language,
  placement,
}: {
  labels: Pick<DnsLabels, "copied" | "copyError">;
  language: Language;
  value: string;
  kind: CopyKind;
  label: string;
  placement: "winner" | "details" | "export" | "guide";
}) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(value);
      setState("copied");
      // Only categorical fields may leave the browser. A custom URL can contain a token.
      trackEvent("DNS Copy", { language, kind, placement });
      timer.current = setTimeout(() => setState("idle"), 1800);
    } catch {
      trackTool("Tool Error", { tool: "dns-speed-test", mode: "settings", language }, "copy_failed");
      setState("failed");
    }
  }

  const isHost = kind === "android_hostname" && placement !== "guide";
  return (
    <div className={isHost ? "w-full space-y-2" : "min-w-0 max-w-full"}>
      {isHost && (
        <code dir="ltr" className="block text-start select-all font-semibold text-base break-all">
          {value}
        </code>
      )}
      <Button
        type="button"
        onClick={copy}
        variant={isHost ? "default" : "outline"}
        className={
          isHost ? "w-full h-11" : "max-w-full px-2.5 h-auto min-h-10 text-xs whitespace-normal"
        }
        aria-live="polite"
      >
        {state === "copied" ? <Check /> : <Copy />}
        {state === "copied" ? labels.copied : label}
        {!isHost && kind !== "summary" && (
          <code className="min-w-0 truncate max-w-[200px]" dir="ltr">
            {value}
          </code>
        )}
      </Button>
      {state === "failed" && (
        <div className="mt-2 space-y-1">
          <p role="alert" className="text-xs text-destructive">
            {labels.copyError}
          </p>
          <textarea
            readOnly
            dir="ltr"
            aria-label={label}
            value={value}
            onFocus={(e) => e.target.select()}
            className="w-full border rounded-md bg-background font-mono text-sm p-2"
          />
        </div>
      )}
    </div>
  );
}

function Addresses({
  provider,
  placement,
  ...text
}: TextProps & {
  provider: DnsProvider;
  placement: "winner" | "details";
}) {
  const { labels } = text;
  const host = provider.privateDnsHostname;
  const addresses: [CopyKind, string, string][] = [
    ["ipv4_primary", labels.ipv4Primary, provider.ipv4Primary],
    ["ipv4_secondary", labels.ipv4Secondary, provider.ipv4Secondary],
    ["ipv6", "IPv6", provider.ipv6Primary],
    ["doh", "DoH", provider.dohUrl],
  ];
  return (
    <div className="space-y-3 min-w-0">
      {host ? (
        <div className="space-y-2">
          <p className="text-sm font-medium flex items-center gap-2">
            <Smartphone className="size-4" />
            {labels.android}
          </p>
          <DnsCopy
            {...text}
            kind="android_hostname"
            value={host}
            placement={placement}
            label={labels.copyHost}
          />
          <details className="text-sm">
            <summary className="cursor-pointer py-2 font-medium">{labels.androidHelp}</summary>
            <ol className="list-decimal ps-5 space-y-1 leading-relaxed text-muted-foreground">
              {labels.androidSteps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </details>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{labels.noHostname}</p>
      )}
      <div className="flex flex-wrap gap-2">
        {addresses.map(
          ([kind, label, value]) =>
            value &&
            !["—", "DoH / DoT", "Custom DoH"].includes(value) && (
              <DnsCopy
                key={kind}
                {...text}
                kind={kind}
                label={label}
                value={value}
                placement={placement}
              />
            )
        )}
      </div>
    </div>
  );
}

const metricKeys = ["minMs", "avgMs", "maxMs", "jitterMs"] as const;
const metricNames = {
  minMs: "colMin",
  avgMs: "colAvg",
  maxMs: "colMax",
  jitterMs: "colJitter",
} as const;
type SortKey = (typeof metricKeys)[number] | "medianMs" | "reliabilityPct";
const ms = (n?: number | null) => (n == null ? "—" : `${n.toFixed(1)} ms`);

function Metrics({ result, labels }: { result: ResolverBenchmarkResult; labels: DnsLabels }) {
  return (
    <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
      {metricKeys.map((key) => (
        <div key={key}>
          <dt className="text-muted-foreground">{labels[metricNames[key]]}</dt>
          <dd className="font-mono font-medium">
            <bdi dir="ltr">{ms(result[key])}</bdi>
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Details({ provider, result, ...text }: Row & TextProps) {
  const { labels } = text;
  return (
    <div className="p-3 space-y-4 bg-muted/30">
      <div className="lg:hidden">
        <Metrics result={result} labels={labels} />
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs">
        {result.warmupMs !== null && (
          <span>{fill(labels.warmupLabel, { ms: result.warmupMs.toFixed(1) })}</span>
        )}
        {!result.verified && (
          <span>
            {labels.noCorsHint} {labels.timingCount}{" "}
            <bdi dir="ltr">
              {result.successCount}/{result.totalQueries}
            </bdi>
          </span>
        )}
      </div>
      <Addresses {...text} provider={provider} placement="details" />
      <div className="overflow-x-auto rounded-lg border bg-background">
        <table className="w-full text-xs">
          <thead className="bg-muted">
            <tr>
              {[
                labels.detailDomain,
                labels.detailLatency,
                labels.detailStatus,
                labels.detailAnswer,
              ].map((name) => (
                <th key={name} className="p-2 text-start font-medium">
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {result.samples.map((s, i) => (
              <tr key={i}>
                <td className="p-2 font-mono max-w-[200px] break-all">
                  <bdi dir="ltr">{s.domain}</bdi>
                </td>
                <td className="p-2 font-mono whitespace-nowrap">
                  <bdi dir="ltr">{ms(s.latencyMs)}</bdi>
                </td>
                <td className="p-2">
                  {s.rcodeName ??
                    (s.ok
                      ? labels.timingOnly
                      : s.error === "timeout"
                        ? labels.statusTimeout
                        : labels.statusUnreachable)}
                </td>
                <td className="p-2 font-mono max-w-[200px] break-all">
                  <bdi dir="ltr">{s.answers?.join(", ") || "—"}</bdi>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function statusLabel(
  result: ResolverBenchmarkResult | undefined,
  run: DnsRun | null,
  labels: DnsLabels
) {
  if (!run) return labels.statusReady;
  if (!result) return run.status === "running" ? labels.statusQueued : labels.notTested;
  if (result.status === "warming") return labels.statusWarming;
  if (result.status === "running") return labels.statusTesting;
  if (result.status === "aborted") return labels.statusStopped;
  if (result.errorMessage === "timeout") return labels.statusTimeout;
  return labels.statusUnreachable;
}

function download(rows: Row[]) {
  const csv = formatResultsAsCsv(rows);
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `dns-speed-test-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

interface ResultsProps extends TextProps {
  run: DnsRun | null;
  selected: DnsProvider[];
  resultsById: Record<string, ResolverBenchmarkResult>;
  completed: number;
}

export default function DnsResults({
  run,
  selected,
  resultsById,
  completed,
  ...text
}: ResultsProps) {
  const { labels } = text;
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [sort, setSort] = useState<{ key: SortKey; asc: boolean }>({ key: "medianMs", asc: true });
  const done = run?.status === "complete";
  const partial = run?.status === "stopped" || run?.status === "error";
  const providers = run?.providers ?? selected;
  const ranks = done ? dnsRanks(Object.values(resultsById)) : new Map<string, number>();
  const rows = providers.map((provider) => ({
    provider,
    result: resultsById[provider.id],
    rank: ranks.get(provider.id),
  }));
  const winner = rows.find((row) => row.rank === 1);
  const longest = Math.max(50, ...rows.map((r) => r.result?.medianMs ?? 0));

  // Rank is independent of the user's sort order, including in exports.
  if (done || partial)
    rows.sort((a, b) => {
      if (sort.key === "medianMs" && sort.asc && (a.rank || b.rank)) {
        return (a.rank ?? Infinity) - (b.rank ?? Infinity);
      }
      const x = a.result?.[sort.key];
      const y = b.result?.[sort.key];
      if (x == null) return y == null ? 0 : 1;
      if (y == null) return -1;
      return sort.asc ? x - y : y - x;
    });

  function sortable(key: SortKey, label: string, style: string) {
    const active = key === sort.key;
    return (
      <th
        key={key}
        className={style}
        aria-sort={active ? (sort.asc ? "ascending" : "descending") : "none"}
      >
        <button
          type="button"
          disabled={!done && !partial}
          className="min-h-11 font-medium"
          onClick={() => setSort({ key, asc: active ? !sort.asc : key !== "reliabilityPct" })}
        >
          {label}
          {active && (sort.asc ? " ↑" : " ↓")}
        </button>
      </th>
    );
  }

  return (
    <div className="space-y-3">
      {winner && (
        <section
          key={winner.provider.id}
          aria-label={labels.fastestServer}
          className="grid gap-4 md:grid-cols-2 rounded-xl border border-primary/25 bg-muted/25 p-4 sm:p-5"
        >
          <div className="min-w-0 space-y-3">
            <h2 role="status" className="flex items-center gap-2 text-sm font-medium">
              <Trophy className="size-4 text-amber-600" />
              {labels.fastestServer}
            </h2>
            <p className="text-2xl font-semibold break-words">
              <bdi>{winner.provider.name}</bdi>
            </p>
            <dl className="grid grid-cols-2 gap-2">
              <div>
                <dt className="text-sm text-muted-foreground">{labels.colMedian}</dt>
                <dd className="font-mono text-lg font-semibold">
                  <bdi dir="ltr">{ms(winner.result.medianMs)}</bdi>
                </dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">{labels.colReliability}</dt>
                <dd className="font-mono text-lg font-semibold">
                  <bdi dir="ltr">{winner.result.reliabilityPct}%</bdi>
                </dd>
              </div>
            </dl>
            <div className="hidden md:block">
              <Metrics result={winner.result} labels={labels} />
            </div>
          </div>
          <div className="min-w-0 border-t pt-3 md:border-t-0 md:pt-0 md:border-s md:ps-5">
            <Addresses {...text} provider={winner.provider} placement="winner" />
          </div>
        </section>
      )}
      {(partial || (done && !winner)) && (
        <div role="status" className="rounded-xl border p-4 space-y-1">
          <h2 className="font-semibold">
            {done ? labels.none : run.status === "error" ? labels.interrupted : labels.partial}
          </h2>
          <p className="text-sm text-muted-foreground">{done ? labels.noneHint : labels.retry}</p>
        </div>
      )}
      {run && run.status !== "running" && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm">
            {fill(labels.resultsSummary, {
              tested: completed,
              total: providers.length,
              queries: run.queries,
            })}
          </span>
          {done && (
            <div className="flex flex-wrap gap-2">
              <DnsCopy
                {...text}
                label={labels.copyResults}
                value={formatResultsAsMarkdown(rows)}
                kind="summary"
                placement="export"
              />
              <Button
                type="button"
                className="h-10 text-xs"
                variant="outline"
                onClick={() => {
                  download(rows);
                  trackTool("Tool Download", { tool: "dns-speed-test", mode: "csv", language: text.language });
                }}
              >
                <Download />
                {labels.exportCsv}
              </Button>
            </div>
          )}
        </div>
      )}
      <p className="text-sm text-muted-foreground">
        {fill(labels.criteria, { min: MIN_DNS_SUCCESS_PCT })}
      </p>
      <div className="rounded-xl border overflow-x-auto">
        <table className="w-full table-fixed text-sm">
          <thead className="bg-muted/50 text-xs">
            <tr>
              {/* Explicit widths keep the server column stable when the detail
                  row spans columns hidden at narrow breakpoints. */}
              <th className="hidden md:table-cell w-[7%] lg:w-[5%] font-medium">
                {labels.colRank}
              </th>
              <th className="text-start ps-2 sm:ps-4 w-[42%] md:w-[49%] lg:w-[32%] font-medium">
                {labels.colServer}
              </th>
              {sortable("medianMs", labels.colMedian, "w-[29%] md:w-[23%] lg:w-[16%] text-start")}
              {metricKeys.map((key) =>
                sortable(key, labels[metricNames[key]], "hidden lg:table-cell w-[8%] text-end")
              )}
              {sortable("reliabilityPct", labels.colReliability, "w-[22%] md:w-[16%] lg:w-[11%]")}
              <th className="w-[7%] md:w-[5%] lg:w-[4%]">
                <span className="sr-only">{labels.details}</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map(({ provider, result, rank }) => {
              const canExpand = Boolean(result?.samples.length);
              const open = canExpand && expandedId === provider.id;
              const timingOnly = result ? !result.verified : provider.corsMode === "no-cors";
              const median = result?.medianMs;
              const toggle = () => canExpand && setExpandedId(open ? null : provider.id);
              return (
                <Fragment key={provider.id}>
                  <tr
                    onClick={toggle}
                    className={`${canExpand ? "cursor-pointer hover:bg-muted/40" : ""} ${rank === 1 ? "bg-emerald-500/5" : ""}`}
                  >
                    <td className="hidden md:table-cell text-center text-xs">{rank ?? "—"}</td>
                    <td className="ps-2 pe-1 sm:ps-4 py-3">
                      <button
                        type="button"
                        disabled={!canExpand}
                        aria-expanded={canExpand ? open : undefined}
                        className="text-start font-medium break-words w-full min-h-6"
                      >
                        <bdi>{provider.name}</bdi>
                      </button>
                      <p className="text-xs text-muted-foreground break-all">
                        {provider.isCustom ? (
                          labels.customLabel
                        ) : (
                          <bdi dir="ltr">{provider.ipv4Primary}</bdi>
                        )}
                      </p>
                      {timingOnly ? (
                        <p className="text-xs text-muted-foreground">{labels.timingOnly}</p>
                      ) : (
                        done &&
                        !rank &&
                        median != null && (
                          <p className="text-xs text-amber-700 dark:text-amber-400">
                            {labels.insufficient}
                          </p>
                        )
                      )}
                      <div className="hidden md:flex flex-wrap gap-1 text-xs text-muted-foreground">
                        {provider.features.slice(0, 2).map((feat) => (
                          <span key={feat}>{labels.tags[feat]}</span>
                        ))}
                      </div>
                    </td>
                    <td className="text-xs md:text-sm pe-1 break-words">
                      {median != null ? (
                        <>
                          <bdi dir="ltr" className="font-mono font-medium">
                            {ms(median)}
                          </bdi>
                          <div className="h-1 mt-1 bg-muted rounded-full">
                            <div
                              className={`h-full rounded-full ${rank === 1 ? "bg-emerald-600" : "bg-foreground/50"}`}
                              style={{ width: Math.max(4, (median / longest) * 100) + "%" }}
                            />
                          </div>
                        </>
                      ) : (
                        statusLabel(result, run, labels)
                      )}
                    </td>
                    {metricKeys.map((key) => (
                      <td key={key} className="hidden lg:table-cell text-end font-mono text-xs">
                        <bdi dir="ltr">{result?.[key]?.toFixed(1) ?? "—"}</bdi>
                      </td>
                    ))}
                    <td className="text-center font-mono text-xs">
                      {result?.completedQueries && !timingOnly ? (
                        <bdi dir="ltr">
                          {result.successCount}/{result.totalQueries}
                        </bdi>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td>
                      {canExpand && (
                        <ChevronDown className={`size-4 ${open ? "rotate-180" : ""}`} />
                      )}
                    </td>
                  </tr>
                  {open && (
                    <tr>
                      <td colSpan={9}>
                        <Details {...text} provider={provider} result={result} />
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
  );
}
