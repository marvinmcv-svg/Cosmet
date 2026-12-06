import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { AI_SCRAPER, canonicalDestination, isAutomatedAgent, rawFromSearchParams } from "@/lib/crawl-guard";

const REDIRECT_CACHE = "public, max-age=3600, s-maxage=86400";

function cachedRedirect(url: URL) {
  const res = NextResponse.redirect(url, 308);
  res.headers.set("Cache-Control", REDIRECT_CACHE);
  res.headers.set("CDN-Cache-Control", REDIRECT_CACHE);
  res.headers.set("Vercel-CDN-Cache-Control", "public, s-maxage=86400");
  res.headers.set("X-Robots-Tag", "noindex");
  return res;
}

function tiny(status: number, body: string) {
  return new NextResponse(body, {
    status,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=86400, s-maxage=86400",
      "CDN-Cache-Control": "public, s-maxage=86400",
      "Vercel-CDN-Cache-Control": "public, s-maxage=86400",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

const STATIC_ASSET = /\.(?:png|jpe?g|gif|webp|avif|svg|ico|css|js|map|txt|xml|woff2?)$/i;

function isStaticAsset(pathname: string) {
  return pathname.startsWith("/media/") || STATIC_ASSET.test(pathname);
}

export function proxy(request: NextRequest) {
  const url = request.nextUrl.clone();

  // Next image optimizer URLs are an unbounded query-string cache
  // (`/_next/image?url&w&q`). The app serves <img> directly; this path stays closed.
  if (url.pathname === "/_next/image" || url.pathname.startsWith("/_next/image/")) {
    return tiny(404, "Not found");
  }

  const ua = request.headers.get("user-agent") ?? "";
  if (AI_SCRAPER.test(ua)) return tiny(403, "Forbidden");

  if (request.method !== "GET" && request.method !== "HEAD") return NextResponse.next();

  // Files in /public are cached as static assets. A query string would be a
  // separate cache key, so fold every variant back to the bare path.
  if (isStaticAsset(url.pathname)) {
    if (!url.search) return NextResponse.next();
    url.search = "";
    return cachedRedirect(url);
  }

  // Crawlers may fetch the real pages in the sitemap. They may not walk
  // filter, sort, search, or tracking query strings (each one is a render).
  if (isAutomatedAgent(ua) && url.search) {
    url.search = "";
    return cachedRedirect(url);
  }

  const destination = canonicalDestination(url.pathname, rawFromSearchParams(url.searchParams));
  if (destination) {
    const target = request.nextUrl.clone();
    const q = destination.indexOf("?");
    target.pathname = q === -1 ? destination : destination.slice(0, q);
    target.search = q === -1 ? "" : destination.slice(q);
    return cachedRedirect(target);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/webpack-hmr).*)", "/_next/image"],
};
