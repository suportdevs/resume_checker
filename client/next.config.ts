import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // standalone = minimal server.js + traced node_modules, used by the Docker image
  output: "standalone",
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
