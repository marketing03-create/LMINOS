import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_ROLES, requireRole } from "@/lib/auth/authorize";
import { writeAudit } from "@/lib/audit/write";
import { createTikTokConnector } from "@/lib/wati/tiktok-connectors";

const UUID = /^[0-9a-f-]{36}$/i;

/** Connect a TikTok account's DMs: gives the handle its own webhook URL. Body: { accountId, connectionId }. */
export async function POST(request: NextRequest) {
  const auth = await requireRole(ADMIN_ROLES);
  if (!auth.ok) return new NextResponse(auth.error, { status: auth.status });

  const body = (await request.json().catch(() => null)) as { accountId?: unknown; connectionId?: unknown } | null;
  const accountId = typeof body?.accountId === "string" && UUID.test(body.accountId) ? body.accountId : null;
  const connectionId = typeof body?.connectionId === "string" && UUID.test(body.connectionId) ? body.connectionId : null;
  if (!accountId || !connectionId) {
    return NextResponse.json({ ok: false, error: "Choose the TikTok account and the WATI account." }, { status: 400 });
  }

  const made = await createTikTokConnector(accountId, connectionId);
  if (made === null) return NextResponse.json({ ok: false, error: "not found" }, { status: 404 });
  if (made === "taken") return NextResponse.json({ ok: false, error: "That TikTok account is already added." }, { status: 409 });

  await writeAudit({
    actorUserId: auth.userId,
    eventType: "tiktok_dm_connector.added",
    entityType: "tiktok_dm_connector",
    entityId: made.id,
    after: { accountId, connectionId },
  });
  return NextResponse.json({ ok: true, id: made.id });
}
