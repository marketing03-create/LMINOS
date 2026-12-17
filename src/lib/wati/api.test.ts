import { describe, expect, it } from "vitest";
import { cleanEndpoint, cleanToken, newWebhookKey, tiktokAccountsIn } from "./api";

describe("cleanEndpoint", () => {
  it("keeps the tenant URL and drops any API tail", () => {
    expect(cleanEndpoint("https://live-mt-server.wati.io/123456")).toBe("https://live-mt-server.wati.io/123456");
    expect(cleanEndpoint(" https://live-mt-server.wati.io/123456/ ")).toBe("https://live-mt-server.wati.io/123456");
    expect(cleanEndpoint("https://live-mt-server.wati.io/123456/api/v1/getContacts")).toBe("https://live-mt-server.wati.io/123456");
    expect(cleanEndpoint("https://app-server.wati.io")).toBe("https://app-server.wati.io");
  });

  it("refuses anything that isn't WATI over https", () => {
    expect(cleanEndpoint("http://live-mt-server.wati.io/1")).toBeNull();
    expect(cleanEndpoint("https://evil.example.com/wati.io")).toBeNull();
    expect(cleanEndpoint("https://wati.io.evil.com/1")).toBeNull();
    expect(cleanEndpoint("not a url")).toBeNull();
    expect(cleanEndpoint(undefined)).toBeNull();
  });
});

describe("cleanToken", () => {
  it("strips a pasted Bearer prefix", () => {
    expect(cleanToken("Bearer eyJhbGciOiJIUzI1NiJ9.x.y")).toBe("eyJhbGciOiJIUzI1NiJ9.x.y");
    expect(cleanToken("  eyJhbGciOiJIUzI1NiJ9.x.y ")).toBe("eyJhbGciOiJIUzI1NiJ9.x.y");
  });

  it("rejects empty or junk", () => {
    expect(cleanToken("")).toBeNull();
    expect(cleanToken("Bearer ")).toBeNull();
    expect(cleanToken(42)).toBeNull();
  });
});

describe("newWebhookKey", () => {
  it("is long, URL-safe and different every time", () => {
    const a = newWebhookKey();
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(newWebhookKey()).not.toBe(a);
  });
});

describe("tiktokAccountsIn", () => {
  it("keeps only TikTok accounts, with their state", () => {
    const body = {
      channels: [
        { id: "w1", name: "Support", channel: "WhatsApp", phone_number: "60100000000" },
        { id: "t1", name: "TikTok", channel: "TikTok", account_name: "@abangduit.my", connection_status: "enabled" },
        { id: "t2", name: "duitbestie.my", channel: "tiktok", connection_status: "expired" },
      ],
    };
    expect(tiktokAccountsIn(body)).toEqual([
      { id: "t1", name: "abangduit.my", expired: false },
      { id: "t2", name: "duitbestie.my", expired: true },
    ]);
  });
  it("is empty for anything else", () => {
    expect(tiktokAccountsIn(null)).toEqual([]);
    expect(tiktokAccountsIn({ channels: "x" })).toEqual([]);
  });
});
