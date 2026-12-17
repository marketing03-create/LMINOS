/**
 * Daily TikTok DMs per host — the pure part: which host/day rows to show.
 * A day before the host's DMs first reached TT Stars is unknown, so it has no
 * row (never a false 0); after that, a day nobody wrote is a real 0.
 */

/** `since` = Malaysia day of the host's first event from WATI. Null = none yet. */
export type DmHost = { accountId: string; handle: string; since: string | null };
export type DmDayCount = { accountId: string; day: string; dms: number; newDms: number; waiting: number };
export type DmDayRow = DmDayCount & { handle: string; returning: number };
export type DmDayGroup = { day: string; rows: DmDayRow[]; dms: number; newDms: number; returning: number; waiting: number };

const nextDay = (day: string) => new Date(Date.parse(`${day}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

/** Newest day first; in a day, the host with the most DMs first. */
export function dmDayGroups(hosts: DmHost[], counts: DmDayCount[], fromDay: string, toDay: string, today: string): DmDayGroup[] {
  const by = new Map(counts.map((c) => [`${c.accountId}|${c.day}`, c]));
  const started = hosts.filter((h) => h.since !== null);
  const first = started.map((h) => h.since!).concat(counts.map((c) => c.day)).sort()[0];
  if (!first) return [];
  const groups: DmDayGroup[] = [];
  const end = toDay < today ? toDay : today;
  for (let day = fromDay > first ? fromDay : first; day <= end; day = nextDay(day)) {
    const rows: DmDayRow[] = [];
    for (const h of started) {
      const c = by.get(`${h.accountId}|${day}`);
      if (!c && day < h.since!) continue;
      const n = c ?? { accountId: h.accountId, day, dms: 0, newDms: 0, waiting: 0 };
      rows.push({ ...n, handle: h.handle, returning: n.dms - n.newDms });
    }
    if (rows.length === 0) continue;
    rows.sort((a, b) => b.dms - a.dms || a.handle.localeCompare(b.handle));
    const sum = (k: "dms" | "newDms" | "returning" | "waiting") => rows.reduce((s, r) => s + r[k], 0);
    groups.push({ day, rows, dms: sum("dms"), newDms: sum("newDms"), returning: sum("returning"), waiting: sum("waiting") });
  }
  return groups.reverse();
}
