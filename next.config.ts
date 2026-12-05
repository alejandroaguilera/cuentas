import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // Permite levantar varios `next dev` a la vez sobre la misma carpeta (cada uno con su distDir).
  distDir: process.env.NEXT_DIST_DIR || ".next",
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
