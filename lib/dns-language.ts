"use client";

import { useSyncExternalStore } from "react";

export type DnsLanguage = "en" | "ar";

const LANGUAGE_KEY = "purekit.dns.language";
const listeners = new Set<() => void>();
let inMemoryLanguage: DnsLanguage | undefined;

function preferredLanguage(): DnsLanguage {
  if (inMemoryLanguage) return inMemoryLanguage;
  try {
    const saved = localStorage.getItem(LANGUAGE_KEY);
    if (saved === "ar" || saved === "en") return saved;
  } catch {
    /* Storage may be disabled. */
  }
  return /^ar(-|$)/i.test(navigator.language) ? "ar" : "en";
}

function subscribe(update: () => void) {
  listeners.add(update);
  window.addEventListener("languagechange", update);
  window.addEventListener("storage", update);
  return () => {
    listeners.delete(update);
    window.removeEventListener("languagechange", update);
    window.removeEventListener("storage", update);
  };
}

export function setDnsLanguage(language: DnsLanguage) {
  try {
    localStorage.setItem(LANGUAGE_KEY, language);
    inMemoryLanguage = undefined;
  } catch {
    inMemoryLanguage = language;
  }
  // The storage event only fires in other tabs.
  listeners.forEach((update) => update());
}

export function useDnsLanguage() {
  return useSyncExternalStore(subscribe, preferredLanguage, (): DnsLanguage => "en");
}
