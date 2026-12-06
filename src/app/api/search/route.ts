import { NextResponse } from "next/server";
import { search, summary } from "@/lib/catalog";
import { cdnCacheHeaders } from "@/lib/cdn-cache";
import { canonicalSearchPath, normalizeQuery, rawFromSearchParams } from "@/lib/crawl-guard";

const LIMITS = new Set([8, 12, 24, 48]);

export async function GET(req: Request) {
  const url = new URL(req.url);
  const canonical = canonicalSearchPath(rawFromSearchParams(url.searchParams));
  const current = `${url.pathname}${url.search}`;
  if (current !== canonical) {
    return NextResponse.redirect(new URL(canonical, url.origin), { status: 308, headers: cdnCacheHeaders("data") });
  }

  const q = normalizeQuery(url.searchParams.get("q") ?? "") ?? "";
  const requested = Number(url.searchParams.get("limit") ?? 12);
  const limit = LIMITS.has(requested) ? requested : 12;
  if (!q) return NextResponse.json({ items: [] }, { headers: cdnCacheHeaders("data") });
  const items = search({ q }).slice(0, limit).map(summary);
  return NextResponse.json({ items }, { headers: cdnCacheHeaders("data") });
}
