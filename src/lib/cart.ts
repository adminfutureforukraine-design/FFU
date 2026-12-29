"use client";

import { useSyncExternalStore } from "react";

/** Košík žije jen v prohlížeči. Cenu i dostupnost při objednávce znovu ověří databáze. */
export type CartLine = { slug: string; size: string | null; qty: number };

const KEY = "ffu-cart";
const EVENT = "ffu-cart";
const MAX_LINES = 30;
const MAX_QTY = 20;

function read(): CartLine[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((l) => l && typeof l.slug === "string" && /^[a-z0-9-]{1,100}$/.test(l.slug) && Number.isInteger(l.qty))
      .map((l) => ({ slug: l.slug, size: typeof l.size === "string" ? l.size.slice(0, 10) : null, qty: Math.min(Math.max(l.qty, 1), MAX_QTY) }))
      .slice(0, MAX_LINES);
  } catch {
    return [];
  }
}

let cache: CartLine[] | null = null;
let cacheRaw: string | null = null;
function snapshot(): CartLine[] {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    raw = null;
  }
  if (cache && raw === cacheRaw) return cache;
  cacheRaw = raw;
  cache = read();
  return cache;
}
const EMPTY: CartLine[] = [];

function write(lines: CartLine[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(lines.slice(0, MAX_LINES)));
  } catch {
    // Soukromý režim nebo plné úložiště: košík pak vydrží jen do obnovení stránky.
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

export function useCart() {
  return useSyncExternalStore(subscribe, snapshot, () => EMPTY);
}

const same = (a: CartLine, slug: string, size: string | null) => a.slug === slug && a.size === size;

export const cart = {
  add(slug: string, size: string | null, qty = 1) {
    const lines = read();
    const found = lines.find((l) => same(l, slug, size));
    if (found) found.qty = Math.min(found.qty + qty, MAX_QTY);
    else lines.push({ slug, size, qty: Math.min(qty, MAX_QTY) });
    write(lines);
  },
  set(slug: string, size: string | null, qty: number) {
    write(read().map((l) => (same(l, slug, size) ? { ...l, qty: Math.min(Math.max(qty, 1), MAX_QTY) } : l)));
  },
  remove(slug: string, size: string | null) {
    write(read().filter((l) => !same(l, slug, size)));
  },
  clear() {
    write([]);
  },
};
