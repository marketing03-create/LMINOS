import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_ROLES, requireRole } from "@/lib/auth/authorize";
import { writeAudit } from "@/lib/audit/write";
import { updateTikTokConnector } from "@/lib/wati/tiktok-connectors";

const UUID = /^[0-9a-f-]{36}$/i;

/** Change one TikTok DM connector: { isActive } or { action: "rotate-key" }. No delete — off keeps the history. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireRole(ADMIN_ROLES);
  if (!auth.ok) return new NextResponse(auth.error, { status: auth.status });

  const { id } = await params;
  const body = (await request.json().catch(() => null)) as { action?: unknown; isActive?: unknown } | null;
  const rotateKey = body?.action === "rotate-key";
  const isActive = typeof body?.isActive === "boolean" ? body.isActive : undefined;
  if (!UUID.test(id) || (!rotateKey && isActive === undefined)) {
    return NextResponse.json({ ok: false, error: "invalid body" }, { status: 400 });
  }
  if (!(await updateTikTokConnector(id, rotateKey ? { rotateKey } : { isActive }))) {
    return NextResponse.json({ ok: false, error: "not found" }, { status: 404 });
  }
  await writeAudit({
    actorUserId: auth.userId,
    eventType: rotateKey ? "tiktok_dm_connector.webhook_rotated" : "tiktok_dm_connector.updated",
    entityType: "tiktok_dm_connector",
    entityId: id,
    ...(rotateKey ? {} : { after: { isActive } }),
  });
  return NextResponse.json({ ok: true });
}
