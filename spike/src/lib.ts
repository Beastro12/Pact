/** Pure helpers for the spike page. Unit tested in tests/unit/spike-lib.test.ts. */

/** Parses "iPhone OS 17_4_1" / "CPU OS 16_0 like Mac OS X" from a user agent. Returns "17.4.1" or null. */
export function parseIosVersion(ua: string): string | null {
  const m = /\bOS (\d+)[_.](\d+)(?:[_.](\d+))?/.exec(ua);
  if (!m) return null;
  const [, major, minor, patch] = m;
  return patch === undefined ? `${major}.${minor}` : `${major}.${minor}.${patch}`;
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
