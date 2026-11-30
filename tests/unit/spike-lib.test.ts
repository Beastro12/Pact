import { describe, expect, it } from "vitest";
import { errorText, formatBytes, formatResults, parseIosVersion, parseSafariVersionToken, yesNo } from "../../spike/src/lib";

describe("parseIosVersion", () => {
  it("reads an iPhone user agent", () => {
    const ua = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1";
    expect(parseIosVersion(ua)).toBe("17.4.1");
  });
  it("reads a two-part version", () => {
    expect(parseIosVersion("Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X)")).toBe("16.0");
  });
  it("returns null off iOS", () => {
    expect(parseIosVersion("Mozilla/5.0 (X11; Linux x86_64) Chrome/120")).toBeNull();
  });
});

describe("parseSafariVersionToken", () => {
  it("reads the Version/ token", () => {
    const ua = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1";
    expect(parseSafariVersionToken(ua)).toBe("26.0");
  });
  it("returns null when there is none", () => {
    expect(parseSafariVersionToken("Mozilla/5.0 (X11; Linux x86_64) Chrome/120")).toBeNull();
  });
});

describe("errorText", () => {
  it("prefixes errors", () => {
    expect(errorText(new Error("boom"))).toBe("error: boom");
    expect(errorText("plain")).toBe("error: plain");
  });
});

describe("formatBytes", () => {
  it("formats sizes", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2.0 KB");
    expect(formatBytes(5 * 1024 * 1024)).toBe("5.0 MB");
  });
  it("handles bad input", () => {
    expect(formatBytes(NaN)).toBe("unknown");
    expect(formatBytes(-1)).toBe("unknown");
  });
});

describe("formatResults / yesNo", () => {
  it("joins rows as plain text", () => {
    expect(formatResults([{ label: "A", value: "1" }, { label: "B", value: "2" }])).toBe("A: 1\nB: 2");
  });
  it("maps booleans", () => {
    expect(yesNo(true)).toBe("YES");
    expect(yesNo(false)).toBe("NO");
    expect(yesNo(undefined)).toBe("unknown");
  });
});
