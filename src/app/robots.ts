import type { MetadataRoute } from "next";
export default function robots(): MetadataRoute.Robots {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? "https://cosmet.vercel.app";
  return {
    rules: [
      // AI training/scraping crawlers: no value for a store, lots of traffic.
      {
        userAgent: ["GPTBot", "ChatGPT-User", "ClaudeBot", "anthropic-ai", "CCBot", "Bytespider", "Amazonbot", "meta-externalagent", "PerplexityBot", "Google-Extended", "Applebot-Extended", "DataForSeoBot", "AhrefsBot", "SemrushBot", "MJ12bot", "PetalBot", "Diffbot", "ImagesiftBot", "TikTokSpider"],
        disallow: "/",
      },
      // Everyone else: crawl real pages, but not the endless filter/sort/page
      // combinations (every query string is a separate server render).
      { userAgent: "*", allow: "/", disallow: ["/api/", "/checkout", "/carrito", "/favoritos", "/*?*"] },
    ],
    sitemap: `${base}/sitemap.xml`,
  };
}
