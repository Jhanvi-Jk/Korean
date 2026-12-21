import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    tailwindcss(),
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.svg", "apple-touch-icon.png", "pwa-192.png", "pwa-512.png"],
      manifest: {
        name: "한걸음 — TOPIK study",
        short_name: "한걸음",
        description:
          "Phone study for the paper TOPIK: vocabulary, listening, reading, and writing from December 2026 to July 2027.",
        theme_color: "#f4efe6",
        background_color: "#f4efe6",
        display: "standalone",
        orientation: "portrait",
        scope: "/",
        start_url: "/",
        lang: "en",
        categories: ["education"],
        icons: [
          { src: "pwa-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "pwa-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "pwa-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,ico,woff2,webmanifest}"],
        globIgnores: ["**/sw.js"],
        skipWaiting: true,
        clientsClaim: true,
        navigateFallback: "index.html",
        navigateFallbackDenylist: [/^\/\.netlify\//, /^\/sw\.js$/, /^\/api\//],
      },
    }),
  ],
  server: { host: "127.0.0.1", port: 47321, strictPort: true, proxy: { "/api": "http://127.0.0.1:47322" } },
  preview: { host: "0.0.0.0", port: 47321, strictPort: true },
});
