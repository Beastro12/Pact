import preact from "@preact/preset-vite";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import { VitePWA } from "vite-plugin-pwa";

// The benefit library directory. Tests of a worktree without the real files point this at the test fixtures:
//   PACT_LIBRARY_DIR=src/content/library/_fixture npm run build
const root = fileURLToPath(new URL(".", import.meta.url));
const libraryDir = resolve(root, process.env.PACT_LIBRARY_DIR ?? "src/content/library");

const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")) as { version: string };

// Safety rule 1: connect-src 'self'. Injected only into production builds so `vite dev` (inline HMR
// preamble, websocket) keeps working. Tests run against the production build.
// Phase 5 is the one exception: when VITE_PUSH_ORIGIN is set at build time, connect-src also names that single origin
// (the reminder server). Unset means connect-src 'self' exactly, as before. The origin must be https://host (or http on
// 127.0.0.1/localhost for tests), with no path, so the CSP can never be widened by a typo.
const pushOrigin = process.env.VITE_PUSH_ORIGIN ?? "";
if (pushOrigin && !/^(?:https:\/\/[a-z0-9]+(?:[a-z0-9.-]*[a-z0-9])?|http:\/\/(?:127\.0\.0\.1|localhost)(?::\d{2,5})?)$/.test(pushOrigin)) {
  throw new Error(`VITE_PUSH_ORIGIN must be an origin like https://pact-push.example.workers.dev (no path, no wildcard); got "${pushOrigin}"`);
}
const vapidKey = process.env.VITE_VAPID_PUBLIC_KEY ?? "";
if (vapidKey && !/^[A-Za-z0-9_-]{87}$/.test(vapidKey)) {
  throw new Error("VITE_VAPID_PUBLIC_KEY must be the 87-character base64url public key printed by worker/scripts/gen-vapid.mjs");
}
const CSP =
  "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; " +
  `connect-src 'self'${pushOrigin ? ` ${pushOrigin}` : ""}; ` +
  "manifest-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'";

function cspMeta(): Plugin {
  return {
    name: "pact-csp-meta",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      handler: () => [{ tag: "meta", attrs: { "http-equiv": "Content-Security-Policy", content: CSP }, injectTo: "head-prepend" }],
    },
  };
}

export default defineConfig({
  base: "./",
  resolve: { alias: { "@library": libraryDir } },
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
  plugins: [
    preact(),
    cspMeta(),
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: false, // main.tsx registers the worker itself
      workbox: {
        globPatterns: ["**/*.{js,css,html,png,webmanifest}"],
        navigateFallback: "index.html",
        // The push and notification-click handlers (public/push-sw.js). They only ever show "Pact" / "Check-in time".
        importScripts: ["push-sw.js"],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
      },
      manifest: {
        name: "Pact",
        short_name: "Pact",
        description: "30-day habit pacts. Your data stays on your phone.",
        start_url: "./",
        scope: "./",
        display: "standalone",
        background_color: "#1f4d3a",
        theme_color: "#1f4d3a",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png" },
        ],
      },
    }),
  ],
  build: { outDir: "dist", emptyOutDir: true },
  preview: { host: "127.0.0.1", port: 4174, strictPort: true },
});
