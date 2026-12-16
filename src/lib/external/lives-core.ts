/**
 * The shape of a live in the read-only API Adrify pulls (/api/external/lives).
 * Pure (no DB), so what leaves TT Stars is pinned in tests.
 *
 * Built field by field on purpose: a column added to the table later is NOT
 * sent until someone adds it here. Never add customer names, phone numbers,
 * chat text, viewer usernames, remarks (people type phone numbers into them)
 * or staff emails.
 *
 * A null means "not recorded", never zero. `totalPm` and `documents` are sent
 * exactly as stored on each live; a streamer with several lives in a day types
 * the DAY's total into each, so the reader must take them once per day
 * (lib/reports/daily-core.ts does the same).
 */
import type { SessionRow } from "@/lib/tiktok-live/queries";

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** A real calendar day written YYYY-MM-DD. */
export function isDay(s: string | null): s is string {
  if (!s || !DAY.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** A WATI count only means something if WATI was connected for the live. */
export type WhatsappCount = { waLeads: number; tracking: "full" | "partial" | "none" };

export type ExternalLive = {
  id: string;
  handle: string;
  displayName: string;
  /** The person the handle is assigned to NOW; null = nobody. */
  host: string | null;
  startedAt: string;
  durationSeconds: number;
  products: string[];
  views: number;
  peakViewers: number;
  avgViewers: number;
  uniqueViewers: number | null;
  activeViewers: number | null;
  avgWatchSeconds: number | null;
  likes: number;
  comments: number;
  shares: number;
  newFollowers: number | null;
  dms: number | null;
  bioViews: number | null;
  interestedViewers: number | null;
  keywordComments: number;
  whatsappPm: number | null;
  /** WATI was connected part-way through, so whatsappPm is a minimum. */
  whatsappPartial: boolean;
  totalPm: number | null;
  documents: number | null;
};

/** One live as Adrify receives it; null for a live with no start time (it belongs to no day). */
export function toExternalLive(
  s: SessionRow,
  extra: { host: string | null; whatsapp?: WhatsappCount; countedDms?: number }
): ExternalLive | null {
  if (!s.startedAt) return null;
  const wa = extra.whatsapp && extra.whatsapp.tracking !== "none" ? extra.whatsapp : null;
  return {
    id: s.id,
    handle: s.handle,
    displayName: s.displayName,
    host: extra.host,
    startedAt: s.startedAt.toISOString(),
    durationSeconds: s.durationSeconds,
    products: s.products ?? [],
    views: s.totalViews,
    peakViewers: s.peakViewers,
    avgViewers: s.avgViewers,
    uniqueViewers: s.uniqueViewers,
    activeViewers: s.activeViewers,
    avgWatchSeconds: s.avgWatchSeconds,
    likes: s.totalLikes,
    comments: s.totalComments,
    shares: s.totalShares,
    newFollowers: s.newFollowers,
    // What the streamer typed; else the DMs WATI counted (same as the daily report).
    dms: s.directMessages ?? extra.countedDms ?? null,
    bioViews: s.serviceBioViews,
    interestedViewers: s.interestedViewers,
    keywordComments: s.keywordLeads,
    whatsappPm: wa ? wa.waLeads : null,
    whatsappPartial: wa?.tracking === "partial",
    totalPm: s.totalLeads,
    documents: s.filteredLeads,
  };
}