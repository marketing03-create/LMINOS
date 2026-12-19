import { NextResponse, type NextRequest } from "next/server";
import { receiveTikTokWebhook } from "@/lib/wati/tiktok-connectors";

/**
 * WATI's TikTok webhook — one URL per TikTok account:
 *   /api/webhooks/tiktok/<webhook_key>
 *
 * Same rule as the WhatsApp one (webhooks/wati): WATI doesn't sign webhooks, so
 * the random key in the path IS the check. Unknown or switched-off key = 404
 * and nothing is written. Replies never carry any data.
 */
const KEY_RE = /^[A-Za-z0-9_-]{32,100}$/;

export async function POST(request: NextRequest, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  if (!KEY_RE.test(key)) return new NextResponse("not found", { status: 404 });
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return new NextResponse("invalid json", { status: 400 });
  }
  const result = await receiveTikTokWebhook(key, body);
  if (result === "not-found") return new NextResponse("not found", { status: 404 });
  return NextResponse.json({ ok: true, stored: result === "stored" });
}
