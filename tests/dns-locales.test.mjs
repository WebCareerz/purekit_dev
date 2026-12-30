// Run after npm run build to include the static HTML and sitemap checks.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { dnsLocale, localePath, localesForPath } from "../lib/i18n.ts";
import { preferArabicOnLegacyEntry } from "../lib/dns-language.ts";
import { DNS_PROVIDERS } from "../lib/dns-speed-test.ts";

const origin = "https://www.purekit.dev";
const en = "/dns-speed-test/";
const ar = "/ar/dns-speed-test/";
const blog = "https://munir4tech.blogspot.com/";

test("only DNS has an Arabic route", () => {
  assert.deepEqual(localesForPath(en), ["en", "ar"]);
  assert.equal(localePath("ar", en), ar);
  assert.equal(dnsLocale(ar), "ar");
  assert.equal(dnsLocale(en.slice(0, -1)), "en");
  for (const path of ["/", "/privacy/", "/jwt-decoder/", "/php-version-checker/"]) {
    assert.equal(dnsLocale(path), undefined);
    assert.deepEqual(localesForPath(path), ["en"]);
    assert.equal(localePath("ar", path), path);
  }
});

test("legacy referrals respect the visitor's explicit language choice", () => {
  const enter = (saved, source, lang = "en-US") =>
    preferArabicOnLegacyEntry(saved, source, origin, lang);
  assert.equal(enter(null, blog), true);
  assert.equal(enter("en", blog, "ar-MA"), false);
  assert.equal(enter(null, "https://example.org/", "ar-DZ"), true);
  assert.equal(enter(null, "https://munir4tech.blogspot.com.example.org/"), false);
  assert.equal(enter(null, origin + ar, "ar"), false);
  assert.equal(enter(null, "", "ar"), false);
  assert.equal(enter("ar", ""), true);
});

const output = new URL("../out/", import.meta.url);
const read = (file) => readFileSync(new URL(file, output), "utf8");
const skip = !existsSync(output) && "requires npm run build";

function alternates(source) {
  const links = source.match(/<(?:xhtml:)?link\b[^>]*hreflang="[^"]+"[^>]*>/gi) ?? [];
  assert.equal(links.length, 3);
  return Object.fromEntries(links.map((link) => [
    link.match(/hreflang="([^"]+)"/i)[1],
    link.match(/href="([^"]+)"/i)[1],
  ]));
}

test("static DNS pages, localized schemas and sitemap agree before hydration", { skip }, () => {
  const sitemap = read("sitemap.xml").split("<url>").slice(1);
  const expected = { en: origin + en, ar: origin + ar, "x-default": origin + en };
  assert.equal(sitemap.filter((entry) => entry.includes("<loc>" + origin + "/ar/")).length, 1);
  for (const [lang, path, direction, other] of [["en", en, "ltr", ar], ["ar", ar, "rtl", en]]) {
    const html = read(path.slice(1) + "index.html");
    const url = origin + path;
    const dict = JSON.parse(read(lang === "ar" ? "../i18n/dns/ar.json" : "../i18n/en.json"));
    const tool = dict.tools["dns-speed-test"];
    assert.ok(html.includes(`<html lang="${lang}" dir="${direction}">`));
    assert.ok(html.includes(`<title>${tool.metaTitle}</title>`));
    assert.ok(html.includes(`name="description" content="${tool.metaDescription}"`));
    assert.ok(html.includes(`property="og:url" content="${url}"`));
    assert.deepEqual(html.match(/<link rel="canonical"[^>]*>/g), [`<link rel="canonical" href="${url}"/>`]);
    const switches = html.match(/<a [^>]*hreflang=[^>]*>/gi);
    assert.equal(switches.length, 1);
    assert.ok(switches[0].includes(`href="${other}"`));
    assert.deepEqual(alternates(html), expected);
    const entries = sitemap.filter((entry) => entry.includes(`<loc>${url}</loc>`));
    assert.equal(entries.length, 1);
    assert.deepEqual(alternates(entries[0]), expected);
    const schemas = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)]
      .map((match) => JSON.parse(match[1]));
    assert.deepEqual(schemas.map((schema) => schema["@type"]), ["WebApplication", "FAQPage"]);
    assert.equal(schemas[0].name, tool.name);
    assert.deepEqual(
      schemas[1].mainEntity.map((item) => [item.name, item.acceptedAnswer.text]),
      tool.faq.map(({ question, answer }) => [question, answer])
    );
    const body = html.replace(/<script\b[^>]*>.*?<\/script>/gs, "");
    for (const { question, answer } of tool.faq) {
      assert.ok(body.includes(renderToStaticMarkup(question)), question);
      assert.ok(body.includes(renderToStaticMarkup(answer)), question);
    }
    for (const schema of schemas) {
      assert.equal(schema.inLanguage, lang);
      assert.equal(schema.url, url);
    }
  }
});

test("the Arabic guide is crawlable and matches the tested DNS presets", { skip }, () => {
  const html = read("ar/dns-speed-test/index.html");
  const guide = html.match(/<article\b[^>]*>(.*?)<\/article>/s)?.[1];
  assert.ok(guide);
  assert.ok(!read("dns-speed-test/index.html").includes('id="dns-comparison"'));
  assert.ok(html.indexOf('id="dns-test"') < html.indexOf("<article"));
  for (const id of ["dns-comparison", "android-dns", "router-dns", "gaming-dns"]) {
    assert.ok(html.includes(`href="#${id}"`));
    assert.ok(guide.includes(`id="${id}"`));
  }
  const rows = guide.match(/<tr\b[^>]*>.*?<\/tr>/gs);
  for (const id of ["cloudflare", "google", "quad9", "adguard"]) {
    const provider = DNS_PROVIDERS.find((item) => item.id === id);
    const row = rows.find((part) => part.includes(provider.name));
    for (const setting of [provider.ipv4Primary, provider.ipv4Secondary, provider.privateDnsHostname]) {
      assert.ok(row?.includes(`>${setting}</code>`), setting);
    }
  }
});
