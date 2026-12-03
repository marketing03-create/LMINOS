/** Pure wording for "when did this person last use TT Stars" (Users page). */

const MYT_MS = 8 * 60 * 60 * 1000; // Malaysia is UTC+8, no DST
const day = (d: Date) => new Date(d.getTime() + MYT_MS).toISOString().slice(0, 10);

/** "Today, 1:14 pm" · "Yesterday, 9:05 am" · "17 Nov, 12:33 pm" · "8 Sep 2025" — Malaysia time. */
export function lastUsedLabel(at: Date, now: Date): string {
  const local = new Date(at.getTime() + MYT_MS);
  const h = local.getUTCHours();
  const time = `${h % 12 || 12}:${String(local.getUTCMinutes()).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
  if (day(at) === day(now)) return `Today, ${time}`;
  if (day(at) === day(new Date(now.getTime() - 86_400_000))) return `Yesterday, ${time}`;
  const month = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].at(local.getUTCMonth());
  const date = `${local.getUTCDate()} ${month}`;
  return day(at).slice(0, 4) === day(now).slice(0, 4) ? `${date}, ${time}` : `${date} ${day(at).slice(0, 4)}`;
}
