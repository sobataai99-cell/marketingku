import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* Halaman MarketingKu dirender saat diminta (force-dynamic per halaman),
   * karena datanya dari database dan tanggal "hari ini" dipakai di mana-mana.
   * cacheComponents dimatikan supaya konfigurasi itu tidak bertabrakan. */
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
