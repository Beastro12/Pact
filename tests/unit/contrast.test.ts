import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("../../src/styles.css", import.meta.url), "utf8");

/** Parses `--name: #rrggbb;` pairs from a CSS block body. */
function tokens(block: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of block.matchAll(/--([a-z-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)) out[m[1] as string] = (m[2] as string).toLowerCase();
  return out;
}

const rootBlock = /:root\s*\{([^}]*)\}/.exec(css)?.[1] ?? "";
const darkBlock = /@media \(prefers-color-scheme: dark\)\s*\{\s*:root\s*\{([^}]*)\}/.exec(css)?.[1] ?? "";
const light = tokens(rootBlock);
const dark = { ...light, ...tokens(darkBlock) };

function lum(hex: string): number {
  const ch = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (ch[0] as number) + 0.7152 * (ch[1] as number) + 0.0722 * (ch[2] as number);
}
function ratio(a: string, b: string): number {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** Text pairs actually used in styles.css / the components: [foreground token, background token]. Need 4.5:1. */
const TEXT: [string, string][] = [
  ["text", "bg"],
  ["text", "surface"],
  ["muted", "bg"], // .muted, .hint, .disclaimer on the page
  ["muted", "surface"], // .facts dd, tab bar buttons, quiet timeline
  ["accent", "bg"], // links, .today-pill
  ["accent", "surface"], // button.link in cards, current tab
  ["accent-text", "accent"], // button.primary, .seg.on, .chip pressed
  ["ok", "bg"],
  ["ok", "surface"], // .status.ok, .money
  ["err", "bg"], // .slip in .diff
  ["err", "surface"], // .error, .slip
  ["text", "warn-bg"], // .warning
  ["err", "warn-bg"],
  ["b-ver", "surface"],
  ["b-inf", "surface"],
  ["b-unv", "surface"],
  ["b-p", "surface"],
  ["b-ver", "bg"],
  ["b-inf", "bg"],
  ["b-unv", "bg"],
  ["b-p", "bg"],
  ["b-ver", "warn-bg"],
  ["b-inf", "warn-bg"],
  ["b-unv", "warn-bg"],
  ["b-p", "warn-bg"],
];

/** UI boundaries needed to see a control (inputs, buttons) and badge outlines: 3:1 (WCAG 1.4.11). */
const UI: [string, string][] = [
  ["control-line", "bg"], // input/textarea/select borders sit on the page and on cards
  ["control-line", "surface"], // buttons and fields inside cards
  ["accent", "bg"], // focus outline, ring fill, sparkline
  ["accent", "surface"],
  ["warn-line", "warn-bg"],
];

describe.each([
  ["light", light],
  ["dark", dark],
] as const)("WCAG AA contrast, %s tokens", (_name, t) => {
  it("parsed every token", () => {
    for (const k of ["bg", "surface", "text", "muted", "accent", "accent-text", "ok", "err", "warn-bg", "warn-line", "control-line"])
      expect(t[k], `--${k}`).toMatch(/^#[0-9a-f]{6}$/);
  });
  it.each(TEXT)("text --%s on --%s is at least 4.5:1", (fg, bg) => {
    expect(ratio(t[fg] as string, t[bg] as string), `${t[fg]} on ${t[bg]}`).toBeGreaterThanOrEqual(4.5);
  });
  it.each(UI)("UI --%s against --%s is at least 3:1", (fg, bg) => {
    expect(ratio(t[fg] as string, t[bg] as string), `${t[fg]} on ${t[bg]}`).toBeGreaterThanOrEqual(3);
  });
});
