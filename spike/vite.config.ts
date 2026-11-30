import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const here = dirname(fileURLToPath(import.meta.url));

// Relative base: the built page works from any path, so it does not matter whether the Pages URL
// is /mise/ or /Mise/ (repo name casing is unconfirmed).
export default defineConfig({
  root: here,
  base: "./",
  publicDir: resolve(here, "public"),
  define: { __BUILD_TIME__: JSON.stringify(new Date().toISOString()) },
  build: { outDir: resolve(here, "..", "dist-spike"), emptyOutDir: true },
  preview: { host: "127.0.0.1", port: 4173, strictPort: true },
});
