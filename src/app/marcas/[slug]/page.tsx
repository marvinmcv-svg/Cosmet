import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import ShopView, { type ShopParams } from "@/components/ShopView";
import { getBrands } from "@/lib/catalog";
import BrandHero from "@/components/BrandHero";
import brandsJson from "@/data/brands.json";
import { enforceShopCanonical } from "@/lib/shop-canonical";

const BRAND_CONTENT = brandsJson as Record<string, { story: string[]; images: { src: string; w: number; h: number }[] }>;

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<ShopParams> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { slug } = await params;
  const sp = await searchParams;
  const b = getBrands().find((x) => x.slug === slug);
  const queried = Object.values(sp).some(Boolean);
  return { title: b ? b.name : "Marca", robots: queried ? { index: false, follow: false } : undefined };
}

export default async function BrandPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const sp = await searchParams;
  const b = getBrands().find((x) => x.slug === slug);
  if (!b) notFound();
  enforceShopCanonical(`/marcas/${slug}`, sp);
  const content = BRAND_CONTENT[slug];
  return (
    <>
      {content && <BrandHero name={b.name} count={b.count} story={content.story} images={content.images} />}
      <Suspense>
        <ShopView
          params={{ ...sp, marca: slug }}
          basePath={`/marcas/${slug}`}
          title={content ? `Todo ${b.name}` : b.name}
          subtitle={`${b.count} productos de ${b.name} disponibles en Cosmet.`}
          compact={Boolean(content)}
        />
      </Suspense>
    </>
  );
}
