import { NextResponse } from "next/server";
import { and, eq, isNotNull } from "drizzle-orm";
import { db } from "@/db/client";
import { watiConnections } from "@/db/schema";
import { ADMIN_ROLES, requireRole } from "@/lib/auth/authorize";
import { decryptToken } from "@/lib/crypto/envelope";
import { fetchTikTokAccounts, type WatiTikTokAccount } from "@/lib/wati/api";

/**
 * The TikTok accounts connected inside WATI right now, read from WATI's API.
 * Several saved connections can be the same WATI login, so one working token
 * per endpoint is enough. Admin auth. Tokens never leave the server.
 */
export async function POST() {
  const auth = await requireRole(ADMIN_ROLES);
  if (!auth.ok) return new NextResponse(auth.error, { status: auth.status });

  const conns = await db
    .select({ endpoint: watiConnections.apiEndpoint, tokenEnc: watiConnections.apiTokenEnc })
    .from(watiConnections)
    .where(and(eq(watiConnections.isActive, true), isNotNull(watiConnections.apiEndpoint), isNotNull(watiConnections.apiTokenEnc)));

  const accounts = new Map<string, WatiTikTokAccount>();
  const done = new Set<string>();
  let error: string | null = conns.length === 0 ? "No API token saved." : null;
  for (const c of conns) {
    if (done.has(c.endpoint!)) continue;
    let token: string;
    try {
      token = decryptToken(c.tokenEnc!);
    } catch {
      continue;
    }
    const r = await fetchTikTokAccounts(c.endpoint!, token);
    if (r.ok) {
      done.add(c.endpoint!);
      for (const a of r.accounts) accounts.set(a.id, a);
    } else error = r.error;
  }
  if (done.size === 0) return NextResponse.json({ ok: false, error: error ?? "WATI didn't answer." }, { status: 502 });
  return NextResponse.json({ ok: true, accounts: [...accounts.values()] });
}
