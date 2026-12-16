import { NextResponse, type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { tiktokAccounts, users } from "@/db/schema";
import { externalAuthorized } from "@/lib/auth/external";
import { rangeFromParams } from "@/lib/date-range";
import { isDay, toExternalLive, type ExternalLive } from "@/lib/external/lives-core";
import { tiktokLiveSessionList } from "@/lib/tiktok-live/queries";
import { waLeadsForLives } from "@/lib/wati/leads";
import { tiktokDmsForLives } from "@/lib/wati/tiktok";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** More than this in one answer and `truncated` says so (the newest are kept). */
const MAX_LIVES = 5000;
const noStore = { "cache-control": "private, no-store" };

/**
 * Read-only: every live from..to with its numbers, for Adrify's TikTok Live page.
 *
 *   GET /api/external/lives?from=YYYY-MM-DD&to=YYYY-MM-DD   (Malaysia days, inclusive)
 *   Authorization: Bearer <ADRIFY_API_KEY>
 *
 * Public in proxy.ts (Adrify has no login here), so the key is the only check.
 * No customer details: see lib/external/lives-core.ts for what is sent.
 */
export async function GET(request: NextRequest) {
  if (!externalAuthorized(request.headers.get("authorization"))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: noStore });
  }
  const from = request.nextUrl.searchParams.get("from");
  const to = request.nextUrl.searchParams.get("to");
  if (!isDay(from) || !isDay(to) || from > to) {
    return NextResponse.json({ error: "from and to must be YYYY-MM-DD, from first" }, { status: 400, headers: noStore });
  }

  try {
    const { range } = rangeFromParams({ start: from, end: to });
    const rows = await tiktokLiveSessionList(range, MAX_LIVES + 1);
    const truncated = rows.length > MAX_LIVES;
    const sessions = rows.slice(0, MAX_LIVES);
    const ids = sessions.map((s) => s.id);

    const hosts = new Map(
      (
        await db
          .select({ id: tiktokAccounts.id, name: users.fullName })
          .from(tiktokAccounts)
          .leftJoin(users, eq(users.id, tiktokAccounts.assignedStreamerId))
      ).map((h) => [h.id, h.name])
    );
    // WATI numbers are extras: if they can't be read the lives still go out, and `missing` says which are blank.
    const missing: string[] = [];
    const whatsapp = await waLeadsForLives(ids).catch((e) => {
      console.error("[external/lives] whatsapp", e);
      missing.push("whatsappPm");
      return new Map() as Awaited<ReturnType<typeof waLeadsForLives>>;
    });
    const dms = await tiktokDmsForLives(ids).catch((e) => {
      console.error("[external/lives] dms", e);
      missing.push("dms");
      return new Map<string, number>();
    });

    const lives = sessions
      .map((s) =>
        toExternalLive(s, {
          host: hosts.get(s.accountId) ?? null,
          whatsapp: whatsapp.get(s.id),
          countedDms: dms.get(s.id),
        })
      )
      .filter((l): l is ExternalLive => l !== null);

    return NextResponse.json(
      { from, to, generatedAt: new Date().toISOString(), truncated, missing, lives },
      { headers: noStore }
    );
  } catch (e) {
    console.error("[external/lives]", e);
    return NextResponse.json({ error: "Couldn't load the lives" }, { status: 500, headers: noStore });
  }
}