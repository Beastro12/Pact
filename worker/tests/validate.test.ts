import { describe, expect, it } from "vitest";
import { isAllowedEndpoint, validateEndpointOnly, validateEndpointTime, validatePut } from "../src/validate";
import { ENDPOINT, putBody } from "./helpers";

describe("isAllowedEndpoint", () => {
  it.each([
    "https://web.push.apple.com/abc",
    "https://api.push.apple.com/3/device/x",
    "https://fcm.googleapis.com/fcm/send/abc",
    "https://updates.push.services.mozilla.com/wpush/v2/abc",
    "https://wns2-par02p.notify.windows.com/w/?token=abc",
  ])("accepts %s", (u) => expect(isAllowedEndpoint(u)).toBe(true));

  it.each([
    "http://web.push.apple.com/abc",
    "https://evil.example/abc",
    "https://push.apple.com.evil.example/abc",
    "https://evilpush.apple.com.example/abc",
    "https://notpush.apple.com/abc",
    "https://fcm.googleapis.com.evil.example/x",
    "https://user:pw@web.push.apple.com/abc",
    "https://web.push.apple.com:8443/abc",
    "https://127.0.0.1/abc",
    "https://localhost/abc",
    "https://notify.windows.com.evil.test/",
    "ftp://web.push.apple.com/abc",
    "not a url",
    "",
  ])("rejects %s", (u) => expect(isAllowedEndpoint(u)).toBe(false));

  it("rejects an endpoint longer than 512 characters", () => {
    expect(isAllowedEndpoint("https://web.push.apple.com/" + "a".repeat(600))).toBe(false);
  });
});

describe("validatePut", () => {
  it("accepts the exact shape and returns only the known fields", () => {
    const r = validatePut(putBody());
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value).toEqual(putBody());
  });

  it.each([
    ["not an object", "x"],
    ["array", []],
    ["null", null],
    ["unknown top-level field", putBody({ extra: 1 })],
    ["missing time", (() => { const b: Record<string, unknown> = putBody(); delete b.time; return b; })()],
    ["time 24:00", putBody({ time: "24:00" })],
    ["time 9:5", putBody({ time: "9:5" })],
    ["time 21:60", putBody({ time: "21:60" })],
    ["time with seconds", putBody({ time: "21:00:00" })],
    ["tz other", putBody({ tz: "Europe/London" })],
    ["tz lowercase", putBody({ tz: "europe/helsinki" })],
    ["bad host", putBody({ subscription: { endpoint: "https://evil.example/x", keys: { p256dh: "B".repeat(87), auth: "a".repeat(22) } } })],
    ["unknown subscription field", putBody({ subscription: { endpoint: ENDPOINT, expirationTime: null, keys: { p256dh: "B".repeat(87), auth: "a".repeat(22) } } })],
    ["unknown keys field", putBody({ subscription: { endpoint: ENDPOINT, keys: { p256dh: "B".repeat(87), auth: "a".repeat(22), x: "y" } } })],
    ["keys not base64url", putBody({ subscription: { endpoint: ENDPOINT, keys: { p256dh: "B".repeat(86) + "+", auth: "a".repeat(22) } } })],
    ["missing auth", putBody({ subscription: { endpoint: ENDPOINT, keys: { p256dh: "B".repeat(87) } } })],
    ["endpoint not a string", putBody({ subscription: { endpoint: 5, keys: { p256dh: "B".repeat(87), auth: "a".repeat(22) } } })],
  ])("rejects %s", (_name, body) => {
    expect(validatePut(body).ok).toBe(false);
  });
});

describe("validateEndpointTime / validateEndpointOnly", () => {
  it("PATCH shape: exactly endpoint and time", () => {
    expect(validateEndpointTime({ endpoint: ENDPOINT, time: "07:30" }).ok).toBe(true);
    expect(validateEndpointTime({ endpoint: ENDPOINT }).ok).toBe(false);
    expect(validateEndpointTime({ endpoint: ENDPOINT, time: "7:30" }).ok).toBe(false);
    expect(validateEndpointTime({ endpoint: ENDPOINT, time: "07:30", tz: "Europe/Helsinki" }).ok).toBe(false);
    expect(validateEndpointTime({ endpoint: "https://evil.example/x", time: "07:30" }).ok).toBe(false);
  });
  it("DELETE and test shape: exactly endpoint", () => {
    expect(validateEndpointOnly({ endpoint: ENDPOINT }).ok).toBe(true);
    expect(validateEndpointOnly({ endpoint: ENDPOINT, extra: true }).ok).toBe(false);
    expect(validateEndpointOnly({}).ok).toBe(false);
    expect(validateEndpointOnly({ endpoint: "https://evil.example/x" }).ok).toBe(false);
  });
});
