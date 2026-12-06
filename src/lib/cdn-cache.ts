/** Browser may revalidate daily; the CDN holds the object for a year (deployment-scoped). */
export const MEDIA_CACHE_CONTROL = "public, max-age=86400, s-maxage=31536000, stale-while-revalidate=604800";

/** Catalog JSON that does not vary per visitor. */
export const DATA_CACHE_CONTROL = "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800";

export const PRIVATE_NO_STORE = "private, no-store";

export function cdnCacheHeaders(kind: "media" | "data"): Record<string, string> {
  const value = kind === "media" ? MEDIA_CACHE_CONTROL : DATA_CACHE_CONTROL;
  const vercel = kind === "media" ? "public, s-maxage=31536000, stale-while-revalidate=604800" : "public, s-maxage=86400, stale-while-revalidate=604800";
  return {
    "Cache-Control": value,
    "CDN-Cache-Control": value,
    "Vercel-CDN-Cache-Control": vercel,
  };
}
