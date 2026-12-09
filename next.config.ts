import type { NextConfig } from "next";
import { networkInterfaces } from "node:os";

const localDevHosts = [...new Set(Object.values(networkInterfaces()).flatMap(entries =>
  (entries ?? []).filter(entry => entry.family === "IPv4").map(entry => entry.address),
))];

const nextConfig: NextConfig = {
  devIndicators: false,
  allowedDevOrigins: localDevHosts,
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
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
