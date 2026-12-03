import { fileURLToPath } from "node:url";

/** @type {import('next').NextConfig} */
const nextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    serverActions: {
      // photo uploads go through server actions; the backend accepts up to 5 MB
      bodySizeLimit: "6mb",
    },
  },
  turbopack: {
    // the backend has its own package-lock.json in the parent folder; this app's root is here
    root: fileURLToPath(new URL(".", import.meta.url)),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
