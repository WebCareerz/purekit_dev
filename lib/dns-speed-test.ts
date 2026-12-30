export type DnsRecordType = "A" | "AAAA";
export type DnsTestMode = "popular" | "uncached" | "custom";
export type DnsProviderFeature =
  | "unfiltered"
  | "privacy"
  | "malware"
  | "adblock"
  | "dnssec"
  | "nologs"
  | "eu"
  | "apac";

export interface DnsProvider {
  id: string;
  name: string;
  operator: string;
  ipv4Primary: string;
  ipv4Secondary: string;
  ipv6Primary: string;
  dohUrl: string;
  // Android Private DNS uses the provider's DoT hostname, which may vary by
  // filtering preset. Never infer this from a DoH URL or a custom endpoint.
  privateDnsHostname?: string;
  protocol: "wire" | "json";
  /**
   * "cors": provider sends Access-Control-Allow-Origin: *, so we verify DNS answers.
   * "no-cors": provider omits CORS headers; we measure round-trip DoH latency via opaque fetch.
   * "auto": try CORS first on warm-up and fall back to no-cors (used for custom DoH servers).
   */
  corsMode: "cors" | "no-cors" | "auto";
  features: DnsProviderFeature[];
  defaultEnabled: boolean;
  isCustom?: boolean;
}

export interface DnsQuerySample {
  domain: string;
  latencyMs: number | null;
  ok: boolean;
  verified: boolean;
  rcode?: number;
  rcodeName?: string;
  answers?: string[];
  error?: "timeout" | "network" | "http" | "aborted";
}

export type ResolverRunStatus =
  | "idle"
  | "warming"
  | "running"
  | "done"
  | "failed"
  | "aborted";

export interface ResolverBenchmarkResult {
  providerId: string;
  status: ResolverRunStatus;
  verified: boolean;
  warmupMs: number | null;
  samples: DnsQuerySample[];
  completedQueries: number;
  totalQueries: number;
  successCount: number;
  minMs: number | null;
  medianMs: number | null;
  avgMs: number | null;
  maxMs: number | null;
  jitterMs: number | null;
  reliabilityPct: number;
  errorMessage?: string;
}

export const MIN_DNS_SUCCESS_PCT = 80;

// Only rank finished, readable measurements. A fast opaque response might
// even be an HTTP error. The original row stays visible for inspection.
export function dnsRanks(results: ResolverBenchmarkResult[]): Map<string, number> {
  if (results.some((r) => r.status !== "done" && r.status !== "failed")) {
    return new Map();
  }
  const eligible = results.filter(
    (r): r is ResolverBenchmarkResult & { medianMs: number } =>
      r.status === "done" &&
      r.verified &&
      r.medianMs !== null &&
      r.totalQueries > 0 &&
      r.completedQueries === r.totalQueries &&
      r.successCount * 100 >= MIN_DNS_SUCCESS_PCT * r.totalQueries
  );
  eligible.sort((a, b) =>
    a.medianMs - b.medianMs ||
    b.successCount - a.successCount ||
    a.providerId.localeCompare(b.providerId)
  );
  return new Map(eligible.map((r, i) => [r.providerId, i + 1]));
}

export const POPULAR_DOMAINS: readonly string[] = [
  "google.com",
  "github.com",
  "cloudflare.com",
  "wikipedia.org",
  "amazon.com",
  "apple.com",
  "microsoft.com",
  "netflix.com",
  "reddit.com",
  "youtube.com",
  "openai.com",
  "stackoverflow.com",
  "mozilla.org",
  "stripe.com",
  "npmjs.com",
  "docker.com",
  "vercel.com",
  "bbc.com",
  "nytimes.com",
  "linkedin.com",
];

const UNCACHED_BASE_DOMAINS: readonly string[] = [
  "cloudflare.com",
  "google.com",
  "github.com",
  "wikipedia.org",
  "mozilla.org",
  "amazon.com",
  "microsoft.com",
  "apple.com",
  "example.com",
  "ietf.org",
];

export const DNS_PROVIDERS: readonly DnsProvider[] = [
  {
    id: "cloudflare",
    name: "Cloudflare",
    operator: "Cloudflare",
    ipv4Primary: "1.1.1.1",
    ipv4Secondary: "1.0.0.1",
    ipv6Primary: "2606:4700:4700::1111",
    dohUrl: "https://cloudflare-dns.com/dns-query",
    privateDnsHostname: "one.one.one.one",
    protocol: "wire",
    corsMode: "cors",
    features: ["unfiltered", "privacy", "dnssec"],
    defaultEnabled: true,
  },
  {
    id: "google",
    name: "Google Public DNS",
    operator: "Google",
    ipv4Primary: "8.8.8.8",
    ipv4Secondary: "8.8.4.4",
    ipv6Primary: "2001:4860:4860::8888",
    dohUrl: "https://dns.google/dns-query",
    privateDnsHostname: "dns.google",
    protocol: "wire",
    corsMode: "cors",
    features: ["unfiltered", "dnssec"],
    defaultEnabled: true,
  },
  {
    id: "quad9",
    name: "Quad9",
    operator: "Quad9 Foundation",
    ipv4Primary: "9.9.9.9",
    ipv4Secondary: "149.112.112.112",
    ipv6Primary: "2620:fe::fe",
    dohUrl: "https://dns.quad9.net/dns-query",
    privateDnsHostname: "dns.quad9.net",
    protocol: "wire",
    corsMode: "cors",
    features: ["malware", "privacy", "nologs", "dnssec"],
    defaultEnabled: true,
  },
  {
    id: "opendns",
    name: "Cisco OpenDNS",
    operator: "Cisco",
    ipv4Primary: "208.67.222.222",
    ipv4Secondary: "208.67.220.220",
    ipv6Primary: "2620:119:35::35",
    dohUrl: "https://doh.opendns.com/dns-query",
    protocol: "wire",
    corsMode: "no-cors",
    features: ["malware", "dnssec"],
    defaultEnabled: true,
  },
  {
    id: "adguard",
    name: "AdGuard DNS",
    operator: "AdGuard",
    ipv4Primary: "94.140.14.14",
    ipv4Secondary: "94.140.15.15",
    ipv6Primary: "2a10:50c0::ad1:ff",
    dohUrl: "https://dns.adguard-dns.com/dns-query",
    privateDnsHostname: "dns.adguard-dns.com",
    protocol: "wire",
    corsMode: "no-cors",
    features: ["adblock", "privacy", "nologs"],
    defaultEnabled: true,
  },
  {
    id: "controld",
    name: "Control D",
    operator: "Control D",
    ipv4Primary: "76.76.2.0",
    ipv4Secondary: "76.76.10.0",
    ipv6Primary: "2606:1a40::",
    dohUrl: "https://freedns.controld.com/p0",
    privateDnsHostname: "p0.freedns.controld.com",
    protocol: "wire",
    corsMode: "cors",
    features: ["unfiltered", "privacy", "nologs"],
    defaultEnabled: true,
  },
  {
    id: "nextdns",
    name: "NextDNS",
    operator: "NextDNS",
    ipv4Primary: "45.90.28.0",
    ipv4Secondary: "45.90.30.0",
    ipv6Primary: "2a07:a8c0::",
    dohUrl: "https://dns.nextdns.io/dns-query",
    privateDnsHostname: "dns.nextdns.io",
    protocol: "wire",
    corsMode: "no-cors",
    features: ["privacy", "dnssec"],
    defaultEnabled: true,
  },
  {
    id: "mullvad",
    name: "Mullvad DNS",
    operator: "Mullvad",
    ipv4Primary: "194.242.2.2",
    ipv4Secondary: "—",
    ipv6Primary: "2a07:e340::2",
    dohUrl: "https://dns.mullvad.net/dns-query",
    privateDnsHostname: "dns.mullvad.net",
    protocol: "wire",
    corsMode: "no-cors",
    features: ["unfiltered", "privacy", "nologs", "dnssec"],
    defaultEnabled: true,
  },
  {
    id: "cleanbrowsing",
    name: "CleanBrowsing Security",
    operator: "CleanBrowsing",
    ipv4Primary: "185.228.168.9",
    ipv4Secondary: "185.228.169.9",
    ipv6Primary: "2a0d:2a00:1::2",
    dohUrl: "https://doh.cleanbrowsing.org/doh/security-filter/",
    privateDnsHostname: "security-filter-dns.cleanbrowsing.org",
    protocol: "wire",
    corsMode: "cors",
    features: ["malware", "dnssec"],
    defaultEnabled: true,
  },
  {
    id: "dnssb",
    name: "DNS.SB",
    operator: "DNS.SB",
    ipv4Primary: "185.222.222.222",
    ipv4Secondary: "45.11.45.11",
    ipv6Primary: "2a09::",
    dohUrl: "https://doh.dns.sb/dns-query",
    privateDnsHostname: "dot.sb",
    protocol: "wire",
    corsMode: "cors",
    features: ["unfiltered", "privacy", "nologs", "dnssec"],
    defaultEnabled: true,
  },
  {
    id: "cloudflare-security",
    name: "Cloudflare Security",
    operator: "Cloudflare",
    ipv4Primary: "1.1.1.2",
    ipv4Secondary: "1.0.0.2",
    ipv6Primary: "2606:4700:4700::1112",
    dohUrl: "https://security.cloudflare-dns.com/dns-query",
    privateDnsHostname: "security.cloudflare-dns.com",
    protocol: "wire",
    corsMode: "cors",
    features: ["malware", "privacy", "dnssec"],
    defaultEnabled: false,
  },
  {
    id: "controld-ads",
    name: "Control D Ads & Malware",
    operator: "Control D",
    ipv4Primary: "76.76.2.2",
    ipv4Secondary: "76.76.10.2",
    ipv6Primary: "2606:1a40::2",
    dohUrl: "https://freedns.controld.com/p2",
    privateDnsHostname: "p2.freedns.controld.com",
    protocol: "wire",
    corsMode: "cors",
    features: ["adblock", "malware", "privacy"],
    defaultEnabled: false,
  },
  {
    id: "dns4eu",
    name: "DNS4EU",
    operator: "Whalebone / EU",
    ipv4Primary: "86.54.11.100",
    ipv4Secondary: "86.54.11.200",
    ipv6Primary: "2a13:1001::86:54:11:100",
    dohUrl: "https://unfiltered.joindns4.eu/dns-query",
    privateDnsHostname: "unfiltered.joindns4.eu",
    protocol: "wire",
    corsMode: "cors",
    features: ["unfiltered", "privacy", "eu", "dnssec"],
    defaultEnabled: false,
  },
  {
    id: "alidns",
    name: "AliDNS",
    operator: "Alibaba Cloud",
    ipv4Primary: "223.5.5.5",
    ipv4Secondary: "223.6.6.6",
    ipv6Primary: "2400:3200::1",
    dohUrl: "https://dns.alidns.com/resolve",
    privateDnsHostname: "dns.alidns.com",
    protocol: "json",
    corsMode: "cors",
    features: ["unfiltered", "apac"],
    defaultEnabled: false,
  },
  {
    id: "iij",
    name: "IIJ Public DNS",
    operator: "IIJ (Japan)",
    ipv4Primary: "DoH / DoT",
    ipv4Secondary: "—",
    ipv6Primary: "—",
    dohUrl: "https://public.dns.iij.jp/dns-query",
    privateDnsHostname: "public.dns.iij.jp",
    protocol: "wire",
    corsMode: "cors",
    features: ["unfiltered", "apac", "dnssec"],
    defaultEnabled: false,
  },
];

const RCODE_NAMES: Record<number, string> = {
  0: "NOERROR",
  1: "FORMERR",
  2: "SERVFAIL",
  3: "NXDOMAIN",
  4: "NOTIMP",
  5: "REFUSED",
};

const QUERY_TIMEOUT_MS = 3500;
const MAX_CONSECUTIVE_FAILURES = 2;

export function normalizeDomain(raw: string): string | null {
  let s = raw.trim().toLowerCase();
  if (!s) return null;
  s = s.replace(/^[a-z][a-z0-9+.-]*:\/\//, "");
  s = s.split("/")[0]?.split("?")[0]?.split("#")[0] ?? "";
  s = s.split(":")[0] ?? "";
  s = s.replace(/\.+$/, "");
  if (!s || s.length > 253 || !s.includes(".")) return null;
  const labels = s.split(".");
  for (const label of labels) {
    if (!label || label.length > 63) return null;
    if (!/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(label)) return null;
  }
  return s;
}

export function parseCustomDomains(input: string): string[] {
  const parts = input.split(/[\s,;،؛]+/).filter(Boolean);
  const seen = new Set<string>();
  const valid: string[] = [];
  for (const part of parts) {
    const normalized = normalizeDomain(part);
    if (normalized && !seen.has(normalized)) {
      seen.add(normalized);
      valid.push(normalized);
    }
  }
  return valid;
}

export function validateCustomDohUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:") return null;
    if (!url.hostname.includes(".")) return null;
    return url.toString();
  } catch {
    return null;
  }
}

function randomLabel(length = 8): string {
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = new Uint8Array(length);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let out = "";
  for (let i = 0; i < length; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

export function buildDomainList(
  mode: DnsTestMode,
  count: number,
  customDomains: string[]
): string[] {
  if (mode === "uncached") {
    const result: string[] = [];
    for (let i = 0; i < count; i++) {
      const base = UNCACHED_BASE_DOMAINS[i % UNCACHED_BASE_DOMAINS.length];
      result.push(`pk-${randomLabel(8)}.${base}`);
    }
    return result;
  }
  if (mode === "custom" && customDomains.length > 0) {
    const result: string[] = [];
    for (let i = 0; i < count; i++) {
      result.push(customDomains[i % customDomains.length]);
    }
    return result;
  }
  const result: string[] = [];
  for (let i = 0; i < count; i++) {
    result.push(POPULAR_DOMAINS[i % POPULAR_DOMAINS.length]);
  }
  return result;
}

/**
 * Encodes a minimal RFC 1035 / RFC 8484 DNS query packet as base64url (no padding).
 */
export function encodeDnsQuery(domain: string, recordType: DnsRecordType): string {
  const labels = domain.toLowerCase().replace(/\.+$/, "").split(".");
  let qnameLen = 1; // root null terminator
  for (const label of labels) {
    qnameLen += 1 + label.length;
  }

  const packet = new Uint8Array(12 + qnameLen + 4);
  // Header: ID=0 (RFC 8484), Flags=0x0100 (RD=1), QDCOUNT=1
  packet[2] = 0x01;
  packet[5] = 0x01;

  let offset = 12;
  for (const label of labels) {
    packet[offset++] = label.length;
    for (let i = 0; i < label.length; i++) {
      packet[offset++] = label.charCodeAt(i);
    }
  }
  packet[offset++] = 0x00;

  // QTYPE: A = 1, AAAA = 28
  const qtype = recordType === "AAAA" ? 28 : 1;
  packet[offset++] = (qtype >> 8) & 0xff;
  packet[offset++] = qtype & 0xff;
  // QCLASS: IN = 1
  packet[offset++] = 0x00;
  packet[offset++] = 0x01;

  let binary = "";
  for (let i = 0; i < packet.length; i++) {
    binary += String.fromCharCode(packet[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function readDnsName(bytes: Uint8Array, startOffset: number): { name: string; nextOffset: number } {
  const labels: string[] = [];
  let offset = startOffset;
  let nextOffset = startOffset;
  let jumped = false;
  let guard = 0;

  while (offset < bytes.length && guard < 32) {
    guard++;
    const len = bytes[offset];
    if (len === 0) {
      if (!jumped) nextOffset = offset + 1;
      break;
    }
    if ((len & 0xc0) === 0xc0) {
      if (offset + 1 >= bytes.length) break;
      const pointer = ((len & 0x3f) << 8) | bytes[offset + 1];
      if (!jumped) {
        nextOffset = offset + 2;
        jumped = true;
      }
      offset = pointer;
      continue;
    }
    offset++;
    if (offset + len > bytes.length) break;
    let label = "";
    for (let i = 0; i < len; i++) {
      label += String.fromCharCode(bytes[offset + i]);
    }
    labels.push(label);
    offset += len;
    if (!jumped) nextOffset = offset;
  }

  return { name: labels.join("."), nextOffset };
}

function formatIpv6(bytes: Uint8Array, offset: number): string {
  const groups: number[] = [];
  for (let i = 0; i < 8; i++) {
    groups.push((bytes[offset + i * 2] << 8) | bytes[offset + i * 2 + 1]);
  }
  // Find longest run of zeros for :: compression
  let bestStart = -1;
  let bestLen = 0;
  let curStart = -1;
  let curLen = 0;
  for (let i = 0; i < 8; i++) {
    if (groups[i] === 0) {
      if (curStart === -1) curStart = i;
      curLen++;
      if (curLen > bestLen) {
        bestStart = curStart;
        bestLen = curLen;
      }
    } else {
      curStart = -1;
      curLen = 0;
    }
  }
  if (bestLen < 2) {
    return groups.map((g) => g.toString(16)).join(":");
  }
  const head = groups.slice(0, bestStart).map((g) => g.toString(16)).join(":");
  const tail = groups.slice(bestStart + bestLen).map((g) => g.toString(16)).join(":");
  return `${head}::${tail}`;
}

export function decodeDnsWireResponse(buffer: ArrayBuffer): {
  rcode: number;
  rcodeName: string;
  answers: string[];
} {
  const bytes = new Uint8Array(buffer);
  const invalid = { rcode: -1, rcodeName: "INVALID", answers: [] };
  if (bytes.length < 12) return invalid;
  const flags = (bytes[2] << 8) | bytes[3];
  if (!(flags & 0x8000) || (flags & 0x0200)) return invalid;
  const rcode = flags & 0x0f;
  const qdcount = (bytes[4] << 8) | bytes[5];
  const ancount = (bytes[6] << 8) | bytes[7];

  // Each request sent here has exactly one question.
  if (qdcount !== 1) return invalid;
  const question = readDnsName(bytes, 12);
  let offset = question.nextOffset + 4;
  if (!question.name || offset > bytes.length) return invalid;

  const answers: string[] = [];
  for (let i = 0; i < ancount; i++) {
    const rr = readDnsName(bytes, offset);
    offset = rr.nextOffset;
    if (offset + 10 > bytes.length) return invalid;
    const type = (bytes[offset] << 8) | bytes[offset + 1];
    const rdlength = (bytes[offset + 8] << 8) | bytes[offset + 9];
    offset += 10;
    if (offset + rdlength > bytes.length) return invalid;

    if (type === 1 && rdlength === 4) {
      answers.push(
        `${bytes[offset]}.${bytes[offset + 1]}.${bytes[offset + 2]}.${bytes[offset + 3]}`
      );
    } else if (type === 28 && rdlength === 16) {
      answers.push(formatIpv6(bytes, offset));
    } else if (type === 5) {
      const cname = readDnsName(bytes, offset).name;
      if (cname) answers.push(cname);
    }
    offset += rdlength;
  }

  return {
    rcode,
    rcodeName: RCODE_NAMES[rcode] ?? `RCODE_${rcode}`,
    answers,
  };
}

function buildDohRequestUrl(
  provider: DnsProvider,
  domain: string,
  recordType: DnsRecordType
): { url: string; accept: string } {
  const sep = provider.dohUrl.includes("?") ? "&" : "?";
  if (provider.protocol === "json") {
    return {
      url: `${provider.dohUrl}${sep}name=${encodeURIComponent(domain)}&type=${recordType}`,
      accept: "application/dns-json",
    };
  }
  const dnsParam = encodeDnsQuery(domain, recordType);
  return {
    url: `${provider.dohUrl}${sep}dns=${dnsParam}`,
    accept: "application/dns-message",
  };
}

async function executeSingleQuery(
  provider: DnsProvider,
  domain: string,
  recordType: DnsRecordType,
  fetchMode: "cors" | "no-cors",
  signal: AbortSignal,
  mode: DnsTestMode = "popular"
): Promise<DnsQuerySample> {
  const { url, accept } = buildDohRequestUrl(provider, domain, recordType);
  const timeoutController = new AbortController();
  const onParentAbort = () => timeoutController.abort();
  signal.addEventListener("abort", onParentAbort, { once: true });
  const timer = setTimeout(() => timeoutController.abort(), QUERY_TIMEOUT_MS);

  const startedAt = performance.now();
  try {
    const res = await fetch(url, {
      method: "GET",
      mode: fetchMode,
      cache: "no-store",
      credentials: "omit",
      headers: { Accept: accept },
      signal: timeoutController.signal,
    });

    if (fetchMode === "no-cors") {
      const elapsed = performance.now() - startedAt;
      return {
        domain,
        latencyMs: roundMs(elapsed),
        ok: true,
        verified: false,
      };
    }

    if (!res.ok) {
      return {
        domain,
        latencyMs: null,
        ok: false,
        verified: true,
        error: "http",
      };
    }

    // Random subdomains intentionally exercise negative lookups. Refused,
    // malformed and failed DNS replies must not win on a quick HTTP 200.
    const isValidReply = (code: number) => code === 0 || (mode === "uncached" && code === 3);
    if (provider.protocol === "json") {
      const data = (await res.json()) as {
        Status?: number;
        Answer?: Array<{ data?: string }>;
      };
      const elapsed = performance.now() - startedAt;
      const rcode = typeof data.Status === "number" ? data.Status : -1;
      const answers = Array.isArray(data.Answer)
        ? data.Answer.map((a) => a.data).filter((x): x is string => Boolean(x))
        : [];
      return {
        domain,
        latencyMs: roundMs(elapsed),
        ok: isValidReply(rcode),
        verified: true,
        rcode,
        rcodeName: rcode < 0 ? "INVALID" : RCODE_NAMES[rcode] ?? `RCODE_${rcode}`,
        answers,
      };
    }

    const buf = await res.arrayBuffer();
    const elapsed = performance.now() - startedAt;
    const decoded = decodeDnsWireResponse(buf);
    return {
      domain,
      latencyMs: roundMs(elapsed),
      ok: isValidReply(decoded.rcode),
      verified: true,
      rcode: decoded.rcode,
      rcodeName: decoded.rcodeName,
      answers: decoded.answers,
    };
  } catch {
    if (signal.aborted) {
      return {
        domain,
        latencyMs: null,
        ok: false,
        verified: fetchMode === "cors",
        error: "aborted",
      };
    }
    const isTimeout = timeoutController.signal.aborted;
    return {
      domain,
      latencyMs: null,
      ok: false,
      verified: fetchMode === "cors",
      error: isTimeout ? "timeout" : "network",
    };
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", onParentAbort);
  }
}

export function roundMs(val: number): number {
  return Math.round(val * 10) / 10;
}

export function computeStats(
  samples: DnsQuerySample[],
  totalPlanned: number
): Pick<
  ResolverBenchmarkResult,
  "successCount" | "minMs" | "medianMs" | "avgMs" | "maxMs" | "jitterMs" | "reliabilityPct"
> {
  const latencies = samples
    .filter((s): s is DnsQuerySample & { latencyMs: number } => s.ok && s.latencyMs !== null)
    .map((s) => s.latencyMs);

  const successCount = latencies.length;
  const denom = Math.max(samples.length, totalPlanned, 1);
  const reliabilityPct = Math.round((successCount / denom) * 100);

  if (successCount === 0) {
    return {
      successCount: 0,
      minMs: null,
      medianMs: null,
      avgMs: null,
      maxMs: null,
      jitterMs: null,
      reliabilityPct: 0,
    };
  }

  const sorted = [...latencies].sort((a, b) => a - b);
  const minMs = roundMs(sorted[0]);
  const maxMs = roundMs(sorted[sorted.length - 1]);
  const mid = Math.floor(sorted.length / 2);
  const medianMs =
    sorted.length % 2 === 1
      ? roundMs(sorted[mid])
      : roundMs((sorted[mid - 1] + sorted[mid]) / 2);
  const avgMs = roundMs(latencies.reduce((acc, v) => acc + v, 0) / latencies.length);

  let jitterMs: number | null = 0;
  if (latencies.length >= 2) {
    let diffSum = 0;
    for (let i = 1; i < latencies.length; i++) {
      diffSum += Math.abs(latencies[i] - latencies[i - 1]);
    }
    jitterMs = roundMs(diffSum / (latencies.length - 1));
  }

  return {
    successCount,
    minMs,
    medianMs,
    avgMs,
    maxMs,
    jitterMs,
    reliabilityPct,
  };
}

export async function benchmarkResolver(
  provider: DnsProvider,
  domains: string[],
  recordType: DnsRecordType,
  signal: AbortSignal,
  onUpdate: (result: ResolverBenchmarkResult) => void,
  mode: DnsTestMode = "popular"
): Promise<ResolverBenchmarkResult> {
  let effectiveMode: "cors" | "no-cors" =
    provider.corsMode === "no-cors" ? "no-cors" : "cors";

  const state: ResolverBenchmarkResult = {
    providerId: provider.id,
    status: "warming",
    verified: effectiveMode === "cors",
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

  onUpdate({ ...state });

  // 1. Warm-up request (establishes TCP + TLS + HTTP/2 keep-alive; excluded from latency stats)
  let warmup = await executeSingleQuery(
    provider,
    "example.com",
    recordType,
    effectiveMode,
    signal
  );

  // If custom server failed CORS on warm-up (not aborted/timeout), fall back to no-cors
  if (
    !warmup.ok &&
    provider.corsMode === "auto" &&
    warmup.error === "network" &&
    !signal.aborted
  ) {
    effectiveMode = "no-cors";
    state.verified = false;
    warmup = await executeSingleQuery(
      provider,
      "example.com",
      recordType,
      "no-cors",
      signal
    );
  }

  if (signal.aborted) {
    state.status = "aborted";
    onUpdate({ ...state });
    return state;
  }

  if (warmup.ok && warmup.latencyMs !== null) {
    state.warmupMs = warmup.latencyMs;
  }

  state.status = "running";
  onUpdate({ ...state });

  let consecutiveFailures = warmup.ok ? 0 : 1;
  const samples: DnsQuerySample[] = [];

  for (let i = 0; i < domains.length; i++) {
    if (signal.aborted) {
      state.status = "aborted";
      break;
    }

    const sample = await executeSingleQuery(
      provider,
      domains[i],
      recordType,
      effectiveMode,
      signal,
      mode
    );

    if (signal.aborted || sample.error === "aborted") {
      state.status = "aborted";
      break;
    }

    samples.push(sample);
    if (sample.ok) {
      consecutiveFailures = 0;
    } else {
      consecutiveFailures++;
    }

    const stats = computeStats(samples, domains.length);
    Object.assign(state, stats, {
      samples: [...samples],
      completedQueries: samples.length,
    });
    onUpdate({ ...state });

    // Early bailout if resolver is clearly unreachable or blocked
    if (consecutiveFailures >= MAX_CONSECUTIVE_FAILURES && state.successCount === 0) {
      state.status = "failed";
      state.errorMessage =
        sample.error === "timeout" ? "timeout" : "unreachable";
      onUpdate({ ...state });
      return state;
    }
  }

  if (state.status !== "aborted") {
    const finalStats = computeStats(samples, domains.length);
    Object.assign(state, finalStats, {
      samples: [...samples],
      completedQueries: samples.length,
      status: finalStats.successCount > 0 ? "done" : "failed",
      errorMessage:
        finalStats.successCount === 0
          ? samples[samples.length - 1]?.error === "timeout"
            ? "timeout"
            : "unreachable"
          : undefined,
    });
  }

  onUpdate({ ...state });
  return state;
}

export function formatResultsAsCsv(
  rows: Array<{ provider: DnsProvider; result: ResolverBenchmarkResult }>
): string {
  const header = [
    "Rank",
    "DNS Server",
    "IPv4 Primary",
    "IPv4 Secondary",
    "DoH URL",
    "Median (ms)",
    "Average (ms)",
    "Min (ms)",
    "Max (ms)",
    "Jitter (ms)",
    "Warmup (ms)",
    "Success",
    "Total",
    "Verified",
  ];
  const lines = [header.join(",")];
  const ranks = dnsRanks(rows.map((row) => row.result));
  rows.forEach(({ provider, result }) => {
    const cols = [
      String(ranks.get(provider.id) ?? ""),
      `"${provider.name.replace(/"/g, '""')}"`,
      provider.ipv4Primary,
      provider.ipv4Secondary,
      provider.dohUrl,
      result.medianMs !== null ? String(result.medianMs) : "",
      result.avgMs !== null ? String(result.avgMs) : "",
      result.minMs !== null ? String(result.minMs) : "",
      result.maxMs !== null ? String(result.maxMs) : "",
      result.jitterMs !== null ? String(result.jitterMs) : "",
      result.warmupMs !== null ? String(result.warmupMs) : "",
      result.verified ? String(result.successCount) : "",
      String(result.totalQueries),
      result.verified ? "CORS" : "Timing-only",
    ];
    lines.push(cols.join(","));
  });
  return lines.join("\n");
}

export function formatResultsAsMarkdown(
  rows: Array<{ provider: DnsProvider; result: ResolverBenchmarkResult }>
): string {
  const lines = [
    "| Rank | DNS Server | Primary IP | Median | Avg | Min | Max | Jitter | Success |",
    "| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |",
  ];
  const ranks = dnsRanks(rows.map((row) => row.result));
  rows.forEach(({ provider, result }) => {
    const place = ranks.get(provider.id);
    const rank = place ? `#${place}` : "—";
    const fmt = (v: number | null) => (v !== null ? `${v.toFixed(1)} ms` : "—");
    lines.push(
      `| ${rank} | ${provider.name} | \`${provider.ipv4Primary}\` | ${fmt(result.medianMs)} | ${fmt(result.avgMs)} | ${fmt(result.minMs)} | ${fmt(result.maxMs)} | ${fmt(result.jitterMs)} | ${result.verified ? result.successCount + "/" + result.totalQueries : "Timing only"} |`
    );
  });
  return lines.join("\n");
}
