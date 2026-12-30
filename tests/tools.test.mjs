import { test } from "node:test";
import assert from "node:assert/strict";
import { randomFillSync } from "node:crypto";
import { gzipSync, gunzipSync } from "node:zlib";
import { readFileSync } from "node:fs";
import { transformGzip, gzipPreview, base64Blob } from "../lib/gzip.ts";
import { diffJson } from "../lib/json-diff.ts";
import { decodeJwt } from "../lib/jwt.ts";
import { allToolSlugs, directory, popularTools, searchTools } from "../lib/tools.ts";
import { trackTool } from "../lib/analytics.ts";

const { tools } = JSON.parse(readFileSync(new URL("../i18n/en.json", import.meta.url)));

test("GZIP restores arbitrary file bytes, empty files and UTF-8 text exactly", async () => {
  for (const bytes of [Buffer.from(Array.from({ length: 256 }, (_, i) => i)), Buffer.alloc(0), Buffer.from("文 🌍 العربية")]) {
    const restored = await transformGzip(new Blob([gzipSync(bytes)]), "decompress");
    assert.deepEqual(Buffer.from(await restored.arrayBuffer()), bytes);
    const preview = await gzipPreview(restored, "decompress");
    assert.equal(preview.kind, !bytes.length ? "empty" : bytes[0] === 0 ? "binary" : "text");
  }
});

test("large GZIP data round-trips through Base64 without spreading the whole array", async () => {
  const bytes = randomFillSync(Buffer.alloc(256 * 1024));
  const archive = await transformGzip(new Blob([bytes]), "compress");
  const preview = await gzipPreview(archive, "compress");
  assert.equal(preview.kind, "text");
  assert.deepEqual(gunzipSync(Buffer.from(preview.text, "base64")), bytes);
  const restored = await transformGzip(base64Blob(preview.text), "decompress");
  assert.deepEqual(Buffer.from(await restored.arrayBuffer()), bytes);
  assert.equal((await gzipPreview(new Blob([Buffer.alloc(1024 * 1024 + 1)]), "decompress")).kind, "large");
  await assert.rejects(transformGzip(new Blob(["not a gzip"]), "decompress"));
});

test("JWT viewer accepts the three advertised input forms without treating arbitrary strings as JSON objects", () => {
  const jwt = [{ typ: "JWT" }, { demo: "مثال" }].map((v) => Buffer.from(JSON.stringify(v)).toString("base64url")).join(".") + ".sample";
  for (const prefix of ["", "Bearer ", "Authorization: Bearer ", "  authorization:   bEaReR  "]) {
    assert.deepEqual(decodeJwt(prefix + jwt + " ").payloadObj, { demo: "مثال" });
  }
  for (const input of ["Bearer ", "hi", "null.null.", "W10.W10.", jwt + " more", "foo.bar.baz"]) {
    assert.equal(decodeJwt(input), null);
  }
});

test("JSON changes distinguish arrays, objects, null and missing properties in either direction", () => {
  for (const [a, b] of [[{}, null], [[], {}], [{ x: [] }, { x: {} }], [[], null], [{}, { x: null }], [{ x: {} }, { x: null }]]) {
    assert.equal(diffJson(a, b).length, 1);
    assert.equal(diffJson(b, a).length, 1);
  }
  assert.deepEqual(diffJson({ a: 1, b: [null] }, { b: [null], a: 1 }), []);
  assert.deepEqual(diffJson({ a: [3] }, { a: [4] }), ["a[0]: 3 → 4"]);
  assert.deepEqual(diffJson({}, { constructor: 1 }), ["+ constructor: 1"]);
  assert.deepEqual(diffJson({ "x.y": 1 }, { "x.y": 2 }), ['["x.y"]: 1 → 2']);
});

test("directory shows every tool once and ranks phrases consistently in both searches", () => {
  assert.equal(popularTools[0], "dns-speed-test");
  assert.deepEqual([...directory].sort(), [...allToolSlugs].sort());
  for (const [query, slug] of Object.entries({
    "website php checker": "php-version-checker",
    "decode bearer token": "jwt-decoder",
    "compare JSON objects": "json-diff",
    gunzip: "gzip-compress-decompress",
    "GZip decode": "gzip-compress-decompress",
    "8.8.8.8": "dns-speed-test",
    "  DNS   TEST ": "dns-speed-test",
    "php2shell": "php2shell-checker",
  })) assert.equal(searchTools(query, tools)[0], slug, query);
  assert.equal(searchTools("سرعة", { "dns-speed-test": { name: "اختبار سرعة DNS" } })[0], "dns-speed-test");
  assert.deepEqual(searchTools("no-such-tool-xyz", tools), []);
});

test("tool analytics whitelist fields and tolerate a blocked tracker", () => {
  const calls = [];
  globalThis.window = { plausible: (...args) => calls.push(args) };
  try {
    const context = { tool: "html-viewer", mode: "preview", source: "example", input: "private", error: "private" };
    trackTool("Tool Complete", context);
    assert.deepEqual(calls, [["Tool Complete", { props: { tool: context.tool, mode: context.mode, source: context.source } }]]);
    window.plausible = () => { throw new Error("blocked"); };
    assert.doesNotThrow(() => trackTool("Tool Start", context));
  } finally {
    delete globalThis.window;
  }
});
