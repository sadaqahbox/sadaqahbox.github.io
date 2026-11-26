import { resolve } from "path";
import type { VitePWAOptions } from "vite-plugin-pwa";

export const PWA_MANIFEST: VitePWAOptions["manifest"] = {
  name: "Sadaqah Box",
  short_name: "Sadaqah Box",
  description: "Track Your Charity & Sadaqah Contributions",
  theme_color: "#10b981",
  background_color: "#ffffff",
  display: "standalone",
  orientation: "any",
  scope: "/",
  start_url: "/",
  icons: [
    { src: "/android-chrome-72x72.png", sizes: "72x72", type: "image/png" },
    { src: "/android-chrome-96x96.png", sizes: "96x96", type: "image/png" },
    { src: "/android-chrome-144x144.png", sizes: "144x144", type: "image/png" },
    { src: "/android-chrome-192x192.png", sizes: "192x192", type: "image/png" },
    { src: "/android-chrome-256x256.png", sizes: "256x256", type: "image/png" },
    { src: "/android-chrome-384x384.png", sizes: "384x384", type: "image/png" },
    {
      src: "/android-chrome-512x512.png",
      sizes: "512x512",
      type: "image/png",
      purpose: "any maskable",
    },
  ],
  screenshots: [
    {
      src: "/android-chrome-512x512.png",
      sizes: "512x512",
      type: "image/png",
      form_factor: "narrow",
    },
    {
      src: "/android-chrome-512x512.png",
      sizes: "512x512",
      type: "image/png",
      form_factor: "wide",
    },
  ],
};

export const FONT_RUNTIME_CACHING: NonNullable<
  NonNullable<VitePWAOptions["workbox"]>["runtimeCaching"]
> = [
  {
    urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
    handler: "CacheFirst",
    options: {
      cacheName: "google-fonts-cache",
      expiration: {
        maxEntries: 10,
        maxAgeSeconds: 60 * 60 * 24 * 365,
      },
      cacheableResponse: { statuses: [0, 200] },
    },
  },
  {
    urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
    handler: "CacheFirst",
    options: {
      cacheName: "gstatic-fonts-cache",
      expiration: {
        maxEntries: 10,
        maxAgeSeconds: 60 * 60 * 24 * 365,
      },
      cacheableResponse: { statuses: [0, 200] },
    },
  },
];

export function createSharedResolve(rootDir: string) {
  return {
    alias: {
      "@": resolve(rootDir, "./src"),
      "@api": resolve(rootDir, "./src/api"),
    },
  };
}
