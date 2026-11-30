/** Pure helpers for the spike page. Unit tested in tests/unit/spike-lib.test.ts. */

/** Parses "iPhone OS 17_4_1" / "CPU OS 16_0 like Mac OS X" from a user agent. Returns "17.4.1" or null. */
export function parseIosVersion(ua: string): string | null {
  const m = /\bOS (\d+)[_.](\d+)(?:[_.](\d+))?/.exec(ua);
  if (!m) return null;
  const [, major, minor, patch] = m;
  return patch === undefined ? `${major}.${minor}` : `${major}.${minor}.${patch}`;
}

/** Safari's "Version/26.0" token. On iOS 26+ the "OS x_y" part of the UA can be frozen, so show both. */
export function parseSafariVersionToken(ua: string): string | null {
  const m = /\bVersion\/(\d+(?:\.\d+)*)/.exec(ua);
  return m?.[1] ?? null;
}

/** Text shown on a line whose startup check threw or rejected. */
export function errorText(e: unknown): string {
  return `error: ${e instanceof Error ? e.message : String(e)}`;
}

export function formatBytes(n: number): string {
  if (!Number.isFinite(n) || n < 0) return "unknown";
  if (n < 1024) return `${n} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let v = n / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toFixed(1)} ${units[i]}`;
}

export interface ResultRow {
  label: string;
  value: string;
}

/** Plain-text block the owner pastes back into chat. */
export function formatResults(rows: readonly ResultRow[]): string {
  return rows.map((r) => `${r.label}: ${r.value}`).join("\n");
}

export function yesNo(v: boolean | undefined | null): string {
  if (v === undefined || v === null) return "unknown";
  return v ? "YES" : "NO";
}
