// Generates the spike's placeholder PNG icons with no dependencies.
// Run: node scripts/make-icons.mjs   (output is committed; this is only for regeneration)
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const outDirs = [join(here, "..", "spike", "public"), join(here, "..", "public")]; // spike and app
for (const d of outDirs) mkdirSync(d, { recursive: true });

const BG = [0x1f, 0x4d, 0x3a];
const FG = [0xff, 0xff, 0xff];

function crc32(buf) {
  let c;
  let crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

// A blocky "P" on a 10x10 grid, as rectangles [x0, y0, x1, y1] in grid units.
const P_RECTS = [
  [3, 2, 4.5, 8],
  [3, 2, 7, 3.5],
  [5.5, 2, 7, 5.5],
  [3, 4, 7, 5.5],
];

function png(size) {
  const u = size / 10;
  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0; // filter: none
    for (let x = 0; x < size; x++) {
      const inP = P_RECTS.some(([x0, y0, x1, y1]) => x >= x0 * u && x < x1 * u && y >= y0 * u && y < y1 * u);
      const [r, g, b] = inP ? FG : BG;
      const o = y * (size * 3 + 1) + 1 + x * 3;
      raw[o] = r;
      raw[o + 1] = g;
      raw[o + 2] = b;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type: RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

for (const [name, size] of [
  ["icon-192.png", 192],
  ["icon-512.png", 512],
  ["apple-touch-icon.png", 180],
]) {
  for (const d of outDirs) writeFileSync(join(d, name), png(size));
  console.log("wrote", name);
}
