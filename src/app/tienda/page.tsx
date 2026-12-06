import type { Metadata } from "next";
import { Suspense } from "react";
import ShopView, { type ShopParams } from "@/components/ShopView";
import { enforceShopCanonical } from "@/lib/shop-canonical";

type Props = { searchParams: Promise<ShopParams> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const params = await searchParams;
  const queried = Object.values(params).some(Boolean);
  return {
    title: "Tienda",
    description: "Compra fragancias, maquillaje y tratamiento de lujo en Cosmet.",
    robots: queried ? { index: false, follow: false } : undefined,
  };
}

export default async function Shop({ searchParams }: Props) {
  const params = await searchParams;
  enforceShopCanonical("/tienda", params);
  const title = params.q ? `“${params.q}”` : params.ofertas === "1" ? "Ofertas" : "Tienda";
  return (
    <Suspense>
      <ShopView params={params} basePath="/tienda" title={title} subtitle={params.ofertas === "1" ? "Ahorra en tus compras online, en productos seleccionados de nuestras casas más exclusivas." : undefined} />
    </Suspense>
  );
}
