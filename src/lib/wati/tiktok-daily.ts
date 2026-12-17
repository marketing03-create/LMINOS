/**
 * TikTok DMs per host per Malaysia day: how many people wrote, and how many of
 * them for the first time. SERVER-ONLY, admin pages only. Counts people, not
 * messages; someone who reaches the same host through two webhooks is one person.
 */
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { tiktokAccounts, tiktokDmChannels, tiktokDmConnectors, tiktokDmContacts, tiktokDmDays } from "@/db/schema";
import { chatDay } from "./chats";
import { dmDayGroups, type DmDayCount, type DmDayGroup, type DmHost } from "./tiktok-daily-core";

export type DmDaily = { groups: DmDayGroup[]; /** Added, but WATI hasn't sent anything yet. */ waitingHosts: { accountId: string; handle: string }[] };

export async function tiktokDmDaily(
  f: { fromDay: string; toDay: string; accountId?: string; connIds?: string[] },
  now = new Date()
): Promise<DmDaily> {
  const [connectors, channels] = await Promise.all([
    db
      .select({ accountId: tiktokDmConnectors.accountId, handle: tiktokAccounts.handle, connectionId: tiktokDmConnectors.connectionId })
      .from(tiktokDmConnectors)
      .innerJoin(tiktokAccounts, eq(tiktokAccounts.id, tiktokDmConnectors.accountId))
      .where(eq(tiktokDmConnectors.isActive, true)),
    db
      .select({
        id: tiktokDmChannels.id,
        accountId: tiktokAccounts.id,
        handle: tiktokAccounts.handle,
        connectionId: tiktokDmChannels.connectionId,
        firstSeenAt: tiktokDmChannels.firstSeenAt,
      })
      .from(tiktokDmChannels)
      .innerJoin(tiktokAccounts, eq(tiktokAccounts.id, tiktokDmChannels.accountId)),
  ]);
  const wanted = (r: { accountId: string; connectionId: string }) =>
    (!f.accountId || r.accountId === f.accountId) && (!f.connIds?.length || f.connIds.includes(r.connectionId));

  const hosts = new Map<string, DmHost>();
  for (const c of connectors.filter(wanted)) hosts.set(c.accountId, { accountId: c.accountId, handle: c.handle, since: null });
  const mine = channels.filter(wanted);
  for (const c of mine) {
    const day = chatDay(c.firstSeenAt);
    const had = hosts.get(c.accountId)?.since;
    hosts.set(c.accountId, { accountId: c.accountId, handle: c.handle, since: had && had < day ? had : day });
  }

  let counts: DmDayCount[] = [];
  if (mine.length > 0) {
    // One row per person per host: their first DM ever, and who wrote last.
    const people = db.$with("people").as(
      db
        .select({
          accountId: tiktokDmChannels.accountId,
          senderId: tiktokDmContacts.senderId,
          firstDay: sql<string>`to_char(min(${tiktokDmContacts.firstMessageAt}) at time zone 'Asia/Kuala_Lumpur', 'YYYY-MM-DD')`.as("first_day"),
          lastFrom: sql<string | null>`(array_agg(${tiktokDmContacts.latestMessageFrom} order by ${tiktokDmContacts.latestMessageAt} desc nulls last))[1]`.as("last_from"),
          contactIds: sql<string[]>`array_agg(${tiktokDmContacts.id})`.as("contact_ids"),
        })
        .from(tiktokDmContacts)
        .innerJoin(
          tiktokDmChannels,
          and(eq(tiktokDmChannels.connectionId, tiktokDmContacts.connectionId), eq(tiktokDmChannels.channelId, tiktokDmContacts.channelId))
        )
        .where(inArray(tiktokDmChannels.id, mine.map((c) => c.id)))
        .groupBy(tiktokDmChannels.accountId, tiktokDmContacts.senderId)
    );
    const rows = await db
      .with(people)
      .select({
        accountId: people.accountId,
        day: tiktokDmDays.day,
        dms: sql<number>`count(distinct ${people.senderId})::int`,
        newDms: sql<number>`(count(distinct ${people.senderId}) filter (where ${people.firstDay} = ${tiktokDmDays.day}))::int`,
        waiting: sql<number>`(count(distinct ${people.senderId}) filter (where ${people.lastFrom} = 'customer'))::int`,
      })
      .from(people)
      .innerJoin(tiktokDmDays, sql`${tiktokDmDays.contactId} = any(${people.contactIds})`)
      .where(sql`${tiktokDmDays.day} between ${f.fromDay} and ${f.toDay}`)
      .groupBy(people.accountId, tiktokDmDays.day);
    counts = rows.map((r) => ({ ...r, accountId: r.accountId! }));
  }

  const list = [...hosts.values()];
  return {
    groups: dmDayGroups(list, counts, f.fromDay, f.toDay, chatDay(now)),
    waitingHosts: list
      .filter((h) => h.since === null)
      .map(({ accountId, handle }) => ({ accountId, handle }))
      .sort((a, b) => a.handle.localeCompare(b.handle)),
  };
}
