import { FACETS } from "./facets";
import brandSlugs from "../data/brand-slugs.json";

const BRANDS = new Set(brandSlugs);

/**
 * Collapses shop and search URLs onto a finite canonical set so crawlers
 * cannot mint a new uncached origin render with a fresh query string.
 * This module must stay free of the product catalog (the proxy bundles it).
 */

export type RawParams = Record<string, string | string[] | undefined>;

const ORDERS = new Set(["nuevo", "precio-asc", "precio-desc", "nombre", "relevancia"]);
const PRICE_PAIRS = new Set(["0:25", "25:50", "50:100", "100:200", "200:100000"]);
const SEARCH_LIMITS = new Set([8, 12, 24, 48]);
const MAX_PAGE = 10;
const MAX_QUERY = 40;
const MAX_QUERY_WORDS = 4;

const FACET_VALUES = new Map(FACETS.map((f) => [f.key, new Set(f.values.map((v) => v.slug))]));

export const noFollowLink = { prefetch: false, rel: "nofollow" } as const;

function first(value: string | string[] | undefined): string | undefined {
  const v = Array.isArray(value) ? value[0] : value;
  if (!v) return undefined;
  return v;
}

/** Digits only, no leading-zero variants ("050" -> "50"). */
function digits(value: string | undefined): string | undefined {
  if (!value || !/^\d{1,6}$/.test(value)) return undefined;
  return String(Number(value));
}

export function normalizeQuery(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const cleaned = value
    .normalize("NFKC")
    .replace(/[^a-z0-9áéíóúüñ°\s.'+-]/gi, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
    .slice(0, MAX_QUERY);
  const words = cleaned.split(" ").filter(Boolean).slice(0, MAX_QUERY_WORDS);
  const out = words.join(" ");
  return out.length >= 2 ? out : undefined;
}

function slug(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const s = value.toLowerCase();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s) || s.length > 48 || !BRANDS.has(s)) return undefined;
  return s;
}

export function isShopPath(pathname: string): boolean {
  return pathname === "/tienda" || pathname.startsWith("/tienda/") || (pathname.startsWith("/marcas/") && pathname !== "/marcas");
}

export function canonicalShopPath(pathname: string, raw: RawParams): string {
  const dropMarca = pathname.startsWith("/marcas/");
  const sp = new URLSearchParams();
  const q = normalizeQuery(first(raw.q));
  if (q) sp.set("q", q);
  const marca = dropMarca ? undefined : slug(first(raw.marca));
  if (marca) sp.set("marca", marca);
  if (first(raw.ofertas) === "1") sp.set("ofertas", "1");
  const orden = first(raw.orden);
  if (orden && ORDERS.has(orden)) sp.set("orden", orden);
  const min = digits(first(raw.min));
  const max = digits(first(raw.max));
  if (min && max && PRICE_PAIRS.has(`${min}:${max}`)) {
    sp.set("min", min);
    sp.set("max", max);
  }
  const page = Number(first(raw.pagina));
  if (Number.isFinite(page) && page >= 2) sp.set("pagina", String(Math.min(MAX_PAGE, Math.floor(page))));
  for (const facet of FACETS) {
    const value = first(raw[facet.key]);
    if (value && FACET_VALUES.get(facet.key)?.has(value)) sp.set(facet.key, value);
  }
  const s = sp.toString();
  return `${pathname}${s ? `?${s}` : ""}`;
}

export function canonicalSearchPath(raw: RawParams): string {
  const q = normalizeQuery(first(raw.q));
  if (!q) return "/api/search";
  const limit = Number(first(raw.limit));
  const sp = new URLSearchParams();
  sp.set("q", q);
  if (SEARCH_LIMITS.has(limit) && limit !== 12) sp.set("limit", String(limit));
  return `/api/search?${sp.toString()}`;
}

/** Path + query as URLSearchParams would emit it (stable encoding, original order). */
export function requestPath(pathname: string, raw: RawParams): string {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(raw)) {
    const values = Array.isArray(value) ? value : value ? [value] : [];
    for (const v of values) if (v) sp.append(key, v);
  }
  const s = sp.toString();
  return `${pathname}${s ? `?${s}` : ""}`;
}

export function rawFromSearchParams(params: URLSearchParams): RawParams {
  const raw: RawParams = {};
  for (const [key, value] of params.entries()) {
    const prev = raw[key];
    if (prev === undefined) raw[key] = value;
    else if (Array.isArray(prev)) prev.push(value);
    else raw[key] = [prev, value];
  }
  return raw;
}

/**
 * Returns the canonical path when the request is not already canonical.
 * Order, duplicates, unknown keys, and out-of-range values all redirect.
 * `null` means the request path already matches the canonical encoding.
 */
export function canonicalDestination(pathname: string, raw: RawParams): string | null {
  let canonical: string;
  if (pathname === "/api/search") canonical = canonicalSearchPath(raw);
  else if (isShopPath(pathname)) canonical = canonicalShopPath(pathname, raw);
  else if (Object.keys(raw).length === 0) return null;
  else canonical = pathname;

  const current = requestPath(pathname, raw);
  return current === canonical ? null : canonical;
}

export const AI_SCRAPER =
  /GPTBot|ChatGPT-User|ClaudeBot|anthropic-ai|CCBot|Bytespider|Amazonbot|meta-externalagent|PerplexityBot|Google-Extended|Applebot-Extended|DataForSeoBot|AhrefsBot|SemrushBot|MJ12bot|PetalBot|Diffbot|ImagesiftBot|Omgili|cohere-ai|TikTokSpider|YouBot/i;

/** Well-known crawlers. Browser UAs (including Playwright's Chrome) do not match. */
export const AUTOMATED_AGENT =
  /googlebot|bingbot|duckduckbot|baiduspider|yandexbot|slurp|sogou|exabot|ia_archiver|dotbot|rogerbot|spider|crawler|wget|curl\/|python-requests|scrapy|httpclient|libwww|go-http-client|okhttp|headlesschrome|phantomjs|selenium|puppeteer/i;

export function isAutomatedAgent(userAgent: string): boolean {
  if (!userAgent.trim()) return true;
  return AUTOMATED_AGENT.test(userAgent) || AI_SCRAPER.test(userAgent);
}
