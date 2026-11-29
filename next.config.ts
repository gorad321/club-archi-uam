import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // L'ancienne « Galerie » s'appelle désormais « Archives »
  async redirects() {
    return [{ source: "/galerie", destination: "/archives", permanent: true }];
  },
  partialPrefetching: true,
  // Images de la vitrine envoyées par les admins (déjà réduites par le navigateur)
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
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
