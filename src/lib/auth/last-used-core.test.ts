import { describe, expect, it } from "vitest";
import { lastUsedLabel } from "./last-used-core";

describe("lastUsedLabel", () => {
  const now = new Date("2026-12-03T06:33:00Z"); // 2:33 pm MYT
  it("says today and yesterday by the Malaysia day", () => {
    expect(lastUsedLabel(new Date("2026-12-03T05:14:00Z"), now)).toBe("Today, 1:14 pm");
    expect(lastUsedLabel(new Date("2026-12-02T16:05:00Z"), now)).toBe("Today, 12:05 am"); // still 2 Dec in UTC
    expect(lastUsedLabel(new Date("2026-12-02T15:59:00Z"), now)).toBe("Yesterday, 11:59 pm");
  });
  it("gives the date before that, and the year when it isn't this one", () => {
    expect(lastUsedLabel(new Date("2026-11-17T04:33:00Z"), now)).toBe("17 Nov, 12:33 pm");
    expect(lastUsedLabel(new Date("2025-09-08T13:25:00Z"), now)).toBe("8 Sep 2025");
  });
});
