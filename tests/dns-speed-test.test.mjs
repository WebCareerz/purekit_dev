// Run with Node 22.18+ using node --test tests/dns-speed-test.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DNS_PROVIDERS,
  benchmarkResolver,
  dnsRanks,
  formatResultsAsCsv,
  formatResultsAsMarkdown,
  parseCustomDomains,
} from "../lib/dns-speed-test.ts";

function measured(providerId, medianMs, successCount, totalQueries = 5) {
  return {
    providerId,
    status: "done",
    verified: true,
    medianMs,
    successCount,
    totalQueries,
    completedQueries: totalQueries,
    minMs: medianMs,
    maxMs: medianMs,
    avgMs: medianMs,
    jitterMs: 0,
    warmupMs: null,
  };
}

test("20% success and opaque timings cannot beat a verified 80% result", () => {
  const ranks = dnsRanks([
    measured("unreliable", 1, 1),
    { ...measured("timing-only", 2, 5), verified: false },
    measured("eligible", 20, 4),
    measured("slower", 30, 5),
  ]);
  assert.deepEqual(
    [...ranks],
    [
      ["eligible", 1],
      ["slower", 2],
    ]
  );
});

test("the success threshold scales with the selected query count", () => {
  for (const n of [5, 10, 20]) {
    const min = n * 0.8;
    assert.equal(dnsRanks([measured("test", 20, min - 1, n)]).size, 0);
    assert.equal(dnsRanks([measured("test", 20, min, n)]).get("test"), 1);
  }
});

test("unfinished, stopped and all-failed runs have no recommendation", () => {
  const finished = measured("ok", 10, 5);
  const other = measured("other", 5, 4);
  for (const status of ["idle", "running", "warming", "aborted"]) {
    assert.equal(dnsRanks([finished, { ...other, status }]).size, 0);
  }
  assert.equal(dnsRanks([{ ...other, completedQueries: 4 }]).size, 0);
  const failed = { ...other, status: "failed", medianMs: null, successCount: 0 };
  assert.equal(dnsRanks([failed]).size, 0);
  assert.equal(dnsRanks([finished, failed]).get("ok"), 1);
});

test("CSV and Markdown use the same ranks even when sorted by another column", () => {
  const rows = DNS_PROVIDERS.slice(0, 3).map((provider, i) => ({
    provider,
    result: measured(provider.id, [1, 22, 15][i], [1, 5, 4][i]),
  }));
  const csv = formatResultsAsCsv(rows).split("\n").slice(1);
  assert.deepEqual(
    csv.map((line) => line.split(",")[0]),
    ["", "2", "1"]
  );
  const md = formatResultsAsMarkdown(rows).split("\n").slice(2);
  assert.deepEqual(
    md.map((line) => line.split("|")[1].trim()),
    ["—", "#2", "#1"]
  );
});

test("Private DNS hostnames are explicit and preserve the filtering preset", () => {
  const hosts = Object.fromEntries(DNS_PROVIDERS.map((p) => [p.id, p.privateDnsHostname]));
  assert.equal(hosts.cloudflare, "one.one.one.one");
  assert.equal(hosts["cloudflare-security"], "security.cloudflare-dns.com");
  assert.equal(hosts.controld, "p0.freedns.controld.com");
  assert.equal(hosts["controld-ads"], "p2.freedns.controld.com");
  assert.equal(hosts.nextdns, "dns.nextdns.io");
  assert.equal(hosts.opendns, undefined);
  for (const host of Object.values(hosts)) {
    if (host) assert.match(host, /^[a-z0-9.-]+$/);
  }
  assert.deepEqual(parseCustomDomains("example.com،example.org؛example.net"), [
    "example.com",
    "example.org",
    "example.net",
  ]);
});

test("DoH errors and invalid packets never qualify, uncached NXDOMAIN is expected", async (t) => {
  let payload;
  t.mock.method(globalThis, "fetch", async () => new Response(payload));
  async function run(mode = "popular", protocol = "wire") {
    const result = await benchmarkResolver(
      { ...DNS_PROVIDERS[0], protocol },
      Array(5).fill("com"),
      "A",
      new AbortController().signal,
      () => {},
      mode
    );
    return dnsRanks([result]).size;
  }
  const reply = (code) =>
    new Uint8Array([0, 0, 129, 128 | code, 0, 1, 0, 0, 0, 0, 0, 0, 3, 99, 111, 109, 0, 0, 1, 0, 1]);
  for (payload of [new Uint8Array(5), new Uint8Array(12), reply(2), reply(5), reply(3)]) {
    assert.equal(await run(), 0);
  }
  payload = reply(3);
  assert.equal(await run("uncached"), 1);
  payload = reply(0);
  assert.equal(await run(), 1);
  payload = JSON.stringify({ Status: 2 });
  assert.equal(await run("popular", "json"), 0);
  payload = JSON.stringify({ Status: 0 });
  assert.equal(await run("popular", "json"), 1);
});
