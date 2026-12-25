import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  images: { qualities: [75, 90] }, // 90 is for the portrait: 75 smears skin and hair
};

export default nextConfig;
