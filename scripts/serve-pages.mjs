// Serves the assembled site/ the way GitHub Pages serves a project site: under /Pact/, a directory without a
// trailing slash gets a 301 to the slash form, a directory serves its index.html, anything else is a 404.
// Used by the E2E "pages" project so the tested bytes are the bytes that get uploaded.
// Usage: node scripts/serve-pages.mjs [port]   (default 4175)
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "site");
const port = Number(process.argv[2] ?? 4175);
const PREFIX = "/Pact";
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".png": "image/png",
  ".json": "application/json",
};

if (!existsSync(join(root, "index.html"))) {
  console.error("serve-pages: site/ is missing (run npm run build:site first)");
  process.exit(2);
}

createServer((req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  const path = decodeURIComponent(url.pathname);
  if (path !== PREFIX && !path.startsWith(PREFIX + "/")) {
    res.writeHead(404).end("not found");
    return;
  }
  const rel = normalize(path.slice(PREFIX.length)).replace(/^([/\\])+/, "");
  const file = resolve(root, rel);
  if (!file.startsWith(root)) {
    res.writeHead(404).end("not found");
    return;
  }
  if (existsSync(file) && statSync(file).isDirectory()) {
    if (!path.endsWith("/")) {
      res.writeHead(301, { Location: `${path}/${url.search}` }).end();
      return;
    }
    return send(join(file, "index.html"), res);
  }
  send(file, res);
}).listen(port, "127.0.0.1", () => console.log(`serve-pages: http://127.0.0.1:${port}${PREFIX}/`));

function send(file, res) {
  if (!existsSync(file) || !statSync(file).isFile()) {
    res.writeHead(404).end("not found");
    return;
  }
  res.writeHead(200, { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream", "Cache-Control": "no-cache" });
  res.end(readFileSync(file));
}
