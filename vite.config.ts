import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import tailwindcss from "@tailwindcss/vite";

const base =
  process.env.APP_BASE ||
  (process.env.GITHUB_PAGES === "true"
    ? `/${process.env.GITHUB_REPOSITORY?.split("/").pop() ?? "Anaraan-Akhroot"}/`
    : "/");

export default defineConfig({
  base,
  plugins: [
    {
      name: "private-engine-origin",
      transformIndexHtml(html, ctx) {
        const env = loadEnv(
          ctx.server?.config.mode ?? "production",
          process.cwd(),
        );
        if (env.VITE_STUDIO === "true") {
          html = html.replace(
            /connect-src [^;]+;/,
            "connect-src 'self' data: blob:;",
          );
        } else if (env.VITE_ALLOW_PAID === "true") {
          html = html.replace(
            "connect-src ",
            "connect-src https://api.venice.ai https://*.venice.ai https://queue.fal.run https://*.fal.media https://fal.media https://api.replicate.com https://*.replicate.delivery https://replicate.delivery https://gen.pollinations.ai https://enter.pollinations.ai ",
          );
        }
        const origin = env.VITE_COMFY_ORIGIN;
        if (!origin) return html;
        const url = new URL(origin);
        if (url.protocol !== "https:" || url.origin !== origin)
          throw Error(
            "VITE_COMFY_ORIGIN must be an HTTPS origin without path, credentials or trailing slash",
          );
        return html.replace("http://127.0.0.1:8188", origin);
      },
    },
    // Already-open 150f869 tabs still import these exact production URLs.
    // Re-export the current processors without keeping a second implementation.
    {
      name: "legacy-enhance-imports",
      apply: "build",
      generateBundle(_, bundle) {
        for (const [name, hash] of Object.entries({
          upscale: "D2m2av3t",
          film: "jKjG5Kj8",
          math: "Co48D0Dg",
        })) {
          const entry = Object.values(bundle).find(
            (item) =>
              item.type === "chunk" &&
              item.isEntry &&
              item.facadeModuleId?.endsWith("/src/lib/" + name + ".ts"),
          );
          if (!entry) throw Error("Missing processor entry " + name);
          this.emitFile({
            type: "asset",
            fileName: "assets/" + name + "-" + hash + ".js",
            source: 'export * from "../' + entry.fileName + '";',
          });
        }
      },
    },
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icons/*.png", "offline.html"],
      manifest: {
        name: "Anaraan Akhroot Studio",
        short_name: "Anaraan Akhroot",
        description:
          "Private adult studio, image & video generation for mobile",
        theme_color: "#C6A15B",
        background_color: "#0A0A0B",
        display: "standalone",
        orientation: "portrait-primary",
        start_url: base,
        id: base,
        lang: "en",
        dir: "ltr",
        categories: ["entertainment", "photo"],
        display_override: ["standalone", "browser"],
        prefer_related_applications: false,
        shortcuts: [
          {
            name: "Generate",
            url: base + "?generate",
            icons: [{ src: "icons/icon-192.png", sizes: "192x192" }],
          },
          {
            name: "Creative Templates",
            url: base + "?templates",
            icons: [{ src: "icons/icon-192.png", sizes: "192x192" }],
          },
          {
            name: "Gallery",
            url: base + "?gallery",
            icons: [{ src: "icons/icon-192.png", sizes: "192x192" }],
          },
        ],
        share_target: {
          action: base + "share",
          method: "POST",
          enctype: "multipart/form-data",
          params: {
            files: [
              {
                name: "photo",
                accept: [
                  "image/jpeg",
                  "image/png",
                  "image/webp",
                  "video/mp4",
                  "video/webm",
                  "video/quicktime",
                ],
              },
            ],
          },
        },
        scope: base,
        icons: [
          {
            src: "icons/maskable-192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "maskable",
          },
          {
            src: "icons/maskable-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
          {
            src: "icons/icon-192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "icons/icon-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any",
          },
        ],
      },
      workbox: {
        cacheId: "anaaar-akhroot",
        maximumFileSizeToCacheInBytes: 25 * 1024 * 1024,
        importScripts: ["share.js"],
        globPatterns: [
          "**/*.{js,mjs,wasm,onnx,bin,css,html,ico,png,svg,woff2}",
        ],
        navigateFallback: "index.html",
      },
      devOptions: { enabled: false },
    }),
  ],
  build: {
    target: "es2022",
    sourcemap: false,
    rolldownOptions: {
      preserveEntrySignatures: "exports-only",
      input: [
        "index.html",
        "src/lib/upscale.ts",
        "src/lib/film.ts",
        "src/lib/math.ts",
      ],
    },
  },
});
