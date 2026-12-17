/**
 * TikTok DM connectors — one webhook URL per TikTok account. SERVER-ONLY.
 *
 * WATI's TikTok webhook says which WATI channel a DM came through but not the
 * account's name, so the URL it was sent to decides which handle it counts for.
 */
import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { tiktokAccounts, tiktokDmChannels, tiktokDmConnectors, tiktokDmContacts, tiktokDmDays, watiConnections } from "@/db/schema";
import { newWebhookKey } from "./api";
import { chatDay } from "./chats";
import { recordTikTokMessage, recordUnknownEvent } from "./tiktok";
import { parseTikTokMessage } from "./tiktok-core";

export type ConnectorResult = "stored" | "ignored" | "not-found";

/** One call to /api/webhooks/tiktok/<key>. Unknown or switched-off key = "not-found", nothing written. */
export async function receiveTikTokWebhook(key: string, body: unknown, now = new Date()): Promise<ConnectorResult> {
  const [c] = await db
    .select({ id: tiktokDmConnectors.id, accountId: tiktokDmConnectors.accountId, connectionId: tiktokDmConnectors.connectionId })
    .from(tiktokDmConnectors)
    .where(and(eq(tiktokDmConnectors.webhookKey, key), eq(tiktokDmConnectors.isActive, true)))
    .limit(1);
  if (!c) return "not-found";

  const m = parseTikTokMessage(body, now);
  if (!m) {
    // WhatsApp sent here by mistake, or a format we can't read: shape only, never values.
    const type = (body as { eventType?: unknown } | null)?.eventType;
    await recordUnknownEvent(c.connectionId, body, typeof type === "string" ? type.slice(0, 80) : null, now);
    return "ignored";
  }

  // The first DM pins this URL to its WATI channel (one winner if two arrive together).
  await db
    .update(tiktokDmConnectors)
    .set({ channelId: m.channelId })
    .where(and(eq(tiktokDmConnectors.id, c.id), isNull(tiktokDmConnectors.channelId)));
  const [saved] = await db
    .update(tiktokDmConnectors)
    .set({ lastEventAt: now, updatedAt: now })
    .where(eq(tiktokDmConnectors.id, c.id))
    .returning({ channelId: tiktokDmConnectors.channelId });

  await recordTikTokMessage(c.connectionId, m, now, saved?.channelId === m.channelId ? c.accountId : null);
  return "stored";
}

export type ConnectorRow = {
  id: string;
  accountId: string;
  handle: string;
  connectionId: string;
  connectionName: string;
  webhookKey: string;
  channelId: string | null;
  isActive: boolean;
  lastEventAt: Date | null;
  /** Newest DM a customer sent. */
  lastDmAt: Date | null;
  dmsToday: number;
  newToday: number;
  waiting: number;
};

export async function tiktokConnectorList(now = new Date()): Promise<ConnectorRow[]> {
  const rows = await db
    .select({
      id: tiktokDmConnectors.id,
      accountId: tiktokDmConnectors.accountId,
      handle: tiktokAccounts.handle,
      connectionId: tiktokDmConnectors.connectionId,
      connectionName: watiConnections.name,
      webhookKey: tiktokDmConnectors.webhookKey,
      channelId: tiktokDmConnectors.channelId,
      isActive: tiktokDmConnectors.isActive,
      lastEventAt: tiktokDmConnectors.lastEventAt,
    })
    .from(tiktokDmConnectors)
    .innerJoin(tiktokAccounts, eq(tiktokAccounts.id, tiktokDmConnectors.accountId))
    .innerJoin(watiConnections, eq(watiConnections.id, tiktokDmConnectors.connectionId))
    .orderBy(tiktokAccounts.handle);
  if (rows.length === 0) return [];

  const today = chatDay(now);
  // Per handle, over every channel linked to it.
  const stats = await db
    .select({
      accountId: tiktokDmChannels.accountId,
      lastDmAt: sql<string | null>`max(${tiktokDmContacts.lastMessageAt})`,
      dmsToday: sql<number>`(count(distinct ${tiktokDmContacts.senderId}) filter (where ${tiktokDmDays.day} = ${today}))::int`,
      newToday: sql<number>`(count(distinct ${tiktokDmContacts.senderId}) filter (where ${tiktokDmDays.day} = ${today} and to_char(${tiktokDmContacts.firstMessageAt} at time zone 'Asia/Kuala_Lumpur', 'YYYY-MM-DD') = ${today}))::int`,
      waiting: sql<number>`(count(distinct ${tiktokDmContacts.senderId}) filter (where ${tiktokDmDays.day} = ${today} and ${tiktokDmContacts.latestMessageFrom} = 'customer'))::int`,
    })
    .from(tiktokDmChannels)
    .innerJoin(
      tiktokDmContacts,
      and(eq(tiktokDmContacts.connectionId, tiktokDmChannels.connectionId), eq(tiktokDmContacts.channelId, tiktokDmChannels.channelId))
    )
    .leftJoin(tiktokDmDays, eq(tiktokDmDays.contactId, tiktokDmContacts.id))
    .where(sql`${tiktokDmChannels.accountId} is not null`)
    .groupBy(tiktokDmChannels.accountId);
  const by = new Map(stats.map((s) => [s.accountId, s]));
  return rows.map((r) => {
    const s = by.get(r.accountId);
    return {
      ...r,
      lastDmAt: s?.lastDmAt ? new Date(s.lastDmAt) : null,
      dmsToday: s?.dmsToday ?? 0,
      newToday: s?.newToday ?? 0,
      waiting: s?.waiting ?? 0,
    };
  });
}

/** Connect a handle. Null = the handle or WATI account doesn't exist; "taken" = already connected. */
export async function createTikTokConnector(accountId: string, connectionId: string): Promise<{ id: string } | "taken" | null> {
  const [[a], [w]] = await Promise.all([
    db.select({ id: tiktokAccounts.id }).from(tiktokAccounts).where(eq(tiktokAccounts.id, accountId)).limit(1),
    db.select({ id: watiConnections.id }).from(watiConnections).where(eq(watiConnections.id, connectionId)).limit(1),
  ]);
  if (!a || !w) return null;
  const [row] = await db
    .insert(tiktokDmConnectors)
    .values({ accountId, connectionId, webhookKey: newWebhookKey() })
    .onConflictDoNothing({ target: tiktokDmConnectors.accountId })
    .returning({ id: tiktokDmConnectors.id });
  return row ?? "taken";
}

/** Switch on/off, or a new URL (the old one stops working). False = not found. */
export async function updateTikTokConnector(id: string, change: { isActive?: boolean; rotateKey?: boolean }): Promise<boolean> {
  const rows = await db
    .update(tiktokDmConnectors)
    .set({
      ...(change.isActive === undefined ? {} : { isActive: change.isActive }),
      ...(change.rotateKey ? { webhookKey: newWebhookKey() } : {}),
      updatedAt: new Date(),
    })
    .where(eq(tiktokDmConnectors.id, id))
    .returning({ id: tiktokDmConnectors.id });
  return rows.length > 0;
}
