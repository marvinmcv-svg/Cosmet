import { permanentRedirect } from "next/navigation";
import { getBrands } from "@/lib/catalog";
import { canonicalShopPath, requestPath, type RawParams } from "@/lib/crawl-guard";

const BRANDS = new Set(getBrands().map((b) => b.slug));

/** Send non-canonical filter URLs to one cacheable URL before the listing renders. */
export function enforceShopCanonical(pathname: string, params: RawParams) {
  const marca = Array.isArray(params.marca) ? params.marca[0] : params.marca;
  const dropMarca = typeof marca === "string" && marca.length > 0 && !pathname.startsWith("/marcas/") && !BRANDS.has(marca);
  const raw = dropMarca ? { ...params, marca: undefined } : params;
  const canonical = canonicalShopPath(pathname, raw);
  if (requestPath(pathname, params) !== canonical) permanentRedirect(canonical);
}
