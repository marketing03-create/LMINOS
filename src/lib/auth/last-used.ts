/**
 * When each person last used TT Stars, and whether a phone gets their
 * notifications — for the admin Users page. SERVER-ONLY.
 *
 * The login date alone misleads: people stay signed in for months, so a daily
 * user can show a September login. Supabase renews an open session about once
 * an hour while it is in use (`auth.sessions.updated_at`), so the newest of
 * that and the last login is when they were last here, to within the hour.
 * Someone an admin added who never came in has neither → `lastUsedAt` null.
 *
 * Read only, and nothing but the two times leaves the auth schema.
 */
import { sql } from "drizzle-orm";
import { db } from "@/db/client";
import { pushSubscriptions } from "@/db/schema";

export async function lastUsedByUser(): Promise<Map<string, Date | null>> {
  const rows = (await db.execute(sql`
    select u.id::text as id, extract(epoch from greatest(u.last_sign_in_at, max(s.updated_at)))::float8 as at
    from auth.users u left join auth.sessions s on s.user_id = u.id
    group by u.id, u.last_sign_in_at
  `)) as unknown as { id: string; at: number | null }[];
  return new Map(rows.map((r) => [r.id, r.at === null ? null : new Date(Number(r.at) * 1000)]));
}

/** People with at least one phone or browser saved for notifications. */
export async function usersWithNotifications(): Promise<Set<string>> {
  const rows = await db.selectDistinct({ id: pushSubscriptions.userId }).from(pushSubscriptions);
  return new Set(rows.map((r) => r.id));
}
