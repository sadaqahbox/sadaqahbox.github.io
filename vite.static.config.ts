/**
 * Vite Configuration for Static Build (GitHub Pages / Static Hosting)
 */

import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
import {
  PWA_MANIFEST,
  FONT_RUNTIME_CACHING,
  createSharedResolve,
} from "./vite.shared";

export default defineConfig(() => ({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "autoUpdate",
      workbox: {
        maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
        globPatterns: ["**/*.{js,css,html,ico,png,svg,webmanifest,txt}"],
        navigateFallbackDenylist: [/^\/[^/]*\.txt$/],
        runtimeCaching: [
          ...FONT_RUNTIME_CACHING,
          {
            urlPattern: /\/api\//i,
            handler: "NetworkFirst",
            options: {
              cacheName: "api-cache",
              expiration: {
                maxEntries: 50,
                maxAgeSeconds: 60 * 5,
              },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
      manifest: PWA_MANIFEST,
      devOptions: {
        enabled: false,
        type: "module",
      },
    }),
  ],
  build: {
    outDir: "dist/static",
    emptyOutDir: true,
  },
  resolve: createSharedResolve(__dirname),
  optimizeDeps: {
    include: ["@scalar/api-reference-react"],
  },
  define: {
    "import.meta.env.VITE_IS_STATIC_BUILD": JSON.stringify(true),
  },
}));
