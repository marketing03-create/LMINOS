import { describe, expect, it } from "vitest";
import { dmDayGroups } from "./tiktok-daily-core";

const A = { accountId: "a", handle: "one", since: "2026-12-16" };
const B = { accountId: "b", handle: "two", since: "2026-12-17" };
const C = { accountId: "c", handle: "three", since: null };
const n = (accountId: string, day: string, dms: number, newDms: number, waiting = 0) => ({ accountId, day, dms, newDms, waiting });

describe("dmDayGroups", () => {
  it("splits new and returning per host per day, newest day and busiest host first", () => {
    const g = dmDayGroups([A, B], [n("a", "2026-12-16", 5, 5), n("a", "2026-12-17", 4, 1, 2), n("b", "2026-12-17", 6, 6)], "2026-12-10", "2026-12-17", "2026-12-17");
    expect(g.map((x) => x.day)).toEqual(["2026-12-17", "2026-12-16"]);
    expect(g[0].rows.map((r) => [r.handle, r.dms, r.newDms, r.returning])).toEqual([["two", 6, 6, 0], ["one", 4, 1, 3]]);
    expect(g[0]).toMatchObject({ dms: 10, newDms: 7, returning: 3, waiting: 2 });
  });
  it("shows a real 0 once connected, and nothing before", () => {
    const g = dmDayGroups([A, B], [n("a", "2026-12-16", 1, 1)], "2026-12-10", "2026-12-17", "2026-12-17");
    expect(g.map((x) => [x.day, x.rows.map((r) => `${r.handle}:${r.dms}`)])).toEqual([
      ["2026-12-17", ["one:0", "two:0"]],
      ["2026-12-16", ["one:1"]],
    ]);
  });
  it("has no rows for a host WATI hasn't called yet, or for days to come", () => {
    expect(dmDayGroups([C], [], "2026-12-10", "2026-12-17", "2026-12-17")).toEqual([]);
    expect(dmDayGroups([A], [], "2026-12-17", "2026-12-31", "2026-12-17").map((g) => g.day)).toEqual(["2026-12-17"]);
  });
});
