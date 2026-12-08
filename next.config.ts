import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // The marketing home page comes later; until then "/" opens the app.
  redirects: async () => [{ source: "/", destination: "/projects", permanent: false }],
};

export default nextConfig;
