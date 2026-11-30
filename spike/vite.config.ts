import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const here = dirname(fileURLToPath(import.meta.url));

// Pages deploy sets SPIKE_BASE=/mise/. Local and E2E builds use "/".
export default defineConfig({
  root: here,
  base: process.env.SPIKE_BASE ?? "/",
  publicDir: resolve(here, "public"),
  define: { __BUILD_TIME__: JSON.stringify(new Date().toISOString()) },
  build: { outDir: resolve(here, "..", "dist-spike"), emptyOutDir: true },
  preview: { host: "127.0.0.1", port: 4173, strictPort: true },
});
