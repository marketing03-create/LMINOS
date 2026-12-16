import { describe, expect, it } from "vitest";
import { externalAuthorized } from "@/lib/auth/external";
import type { SessionRow } from "@/lib/tiktok-live/queries";
import { isDay, toExternalLive } from "./lives-core";

const row: SessionRow = {
  id: "s1", accountId: "a1", handle: "host1", displayName: "Host One", title: "Loan live",
  startedAt: new Date("2026-12-01T13:00:00Z"), durationSeconds: 3600, peakViewers: 50, avgViewers: 20,
  totalViews: 1000, newFollowers: null, totalLikes: 300, totalComments: 40, totalShares: 5, keywordLeads: 7,
  products: null, uniqueViewers: 600, activeViewers: null, avgWatchSeconds: 45, directMessages: null,
  serviceBioViews: 9, interestedViewers: null, diamonds: 3, totalLeads: 12, filteredLeads: 0,
  remarks: "call Ali 012-345 6789", userEntered: [],
};

describe("what Adrify receives for a live", () => {
  it("sends only the agreed fields: no remarks, title, account id or customer details", () => {
    const live = toExternalLive(row, { host: "Aina" })!;
    expect(Object.keys(live).sort()).toEqual(
      [
        "id", "handle", "displayName", "host", "startedAt", "durationSeconds", "products", "views", "peakViewers",
        "avgViewers", "uniqueViewers", "activeViewers", "avgWatchSeconds", "likes", "comments", "shares",
        "newFollowers", "dms", "bioViews", "interestedViewers", "keywordComments", "whatsappPm", "whatsappPartial",
        "totalPm", "documents",
      ].sort()
    );
    expect(JSON.stringify(live)).not.toContain("6789");
  });

  it("keeps blank and zero apart", () => {
    const live = toExternalLive(row, { host: null })!;
    expect(live.newFollowers).toBeNull();
    expect(live.dms).toBeNull();
    expect(live.whatsappPm).toBeNull();
    expect(live.documents).toBe(0);
  });

  it("uses the typed DM number first, then the counted one", () => {
    expect(toExternalLive(row, { host: null, countedDms: 4 })!.dms).toBe(4);
    expect(toExternalLive({ ...row, directMessages: 9 }, { host: null, countedDms: 4 })!.dms).toBe(9);
  });

  it("leaves WhatsApp blank when WATI wasn't connected, and flags a part count", () => {
    const wa = (tracking: "full" | "partial" | "none") =>
      toExternalLive(row, { host: null, whatsapp: { waLeads: 3, tracking } })!;
    expect(wa("none")).toMatchObject({ whatsappPm: null, whatsappPartial: false });
    expect(wa("partial")).toMatchObject({ whatsappPm: 3, whatsappPartial: true });
    expect(wa("full")).toMatchObject({ whatsappPm: 3, whatsappPartial: false });
  });

  it("skips a live with no start time", () => {
    expect(toExternalLive({ ...row, startedAt: null }, { host: null })).toBeNull();
  });
});

describe("the key and the dates", () => {
  const key = "k".repeat(32);
  it("answers only to the exact key", () => {
    expect(externalAuthorized(`Bearer ${key}`, key)).toBe(true);
    expect(externalAuthorized(`Bearer ${key}x`, key)).toBe(false);
    expect(externalAuthorized(key, key)).toBe(false);
    expect(externalAuthorized(null, key)).toBe(false);
  });
  it("denies everyone when the key is missing or short", () => {
    expect(externalAuthorized("Bearer ", "")).toBe(false);
    expect(externalAuthorized("Bearer undefined", undefined)).toBe(false);
    expect(externalAuthorized("Bearer short", "short")).toBe(false);
  });
  it("accepts real days only", () => {
    expect(isDay("2026-12-01")).toBe(true);
    expect(isDay("2026-02-30")).toBe(false);
    expect(isDay("1/12/2026")).toBe(false);
    expect(isDay(null)).toBe(false);
  });
});