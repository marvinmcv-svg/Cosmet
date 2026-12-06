import type { NextConfig } from "next";
import { MEDIA_CACHE_CONTROL } from "./src/lib/cdn-cache";

const nextConfig: NextConfig = {
  images: {
    // Product photos are already Cache-Control: public, max-age=31536000 on
    // cosmet.com.bo and are referenced directly. The image optimizer would
    // proxy them through /_next/image?url&w&q, which is an unbounded cache key.
    unoptimized: true,
    minimumCacheTTL: 2678400,
    remotePatterns: [{ protocol: "https", hostname: "www.cosmet.com.bo" }],
  },
  async headers() {
    return [
      {
        source: "/media/:path*",
        headers: [
          { key: "Cache-Control", value: MEDIA_CACHE_CONTROL },
          { key: "CDN-Cache-Control", value: MEDIA_CACHE_CONTROL },
          { key: "Vercel-CDN-Cache-Control", value: "public, s-maxage=31536000, stale-while-revalidate=604800" },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
