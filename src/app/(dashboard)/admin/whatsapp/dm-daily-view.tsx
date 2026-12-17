import Link from "next/link";
import { TikTokMark } from "@/components/channel-mark";
import type { DmDaily } from "@/lib/wati/tiktok-daily";
import { dayLabel } from "./row-parts";

/**
 * TikTok DMs per host per day: people who wrote, split into new (first DM ever
 * to that host) and returning. A host's row opens that day's chats.
 */
export function DmDailyView({
  data,
  href,
}: {
  data: DmDaily;
  /** Link to the chats behind a number. */
  href: (to: { day?: string; streamer?: string; only?: "new" | "returning" | "waiting" }) => string;
}) {
  const { groups, waitingHosts } = data;
  const total = (k: "dms" | "newDms" | "returning" | "waiting") => groups.reduce((s, g) => s + g[k], 0);
  const tiles = [
    { label: "All DMs", n: total("dms"), to: href({}) },
    { label: "New", n: total("newDms"), to: href({ only: "new" }) },
    { label: "Returning", n: total("returning"), to: href({ only: "returning" }) },
    { label: "No reply yet", n: total("waiting"), to: href({ only: "waiting" }), warn: true },
  ];
  const num = "px-3 py-3 text-right tabular-nums";
  const warn = (n: number) => (n > 0 ? "font-semibold text-amber-600 dark:text-amber-400" : "text-zinc-500");

  return (
    <>
      <nav aria-label="TikTok DMs" className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {tiles.map((t) => (
          <Link
            key={t.label}
            href={t.to}
            scroll={false}
            className="rounded-xl border border-zinc-200 bg-white px-3 py-2.5 transition-colors active:bg-zinc-50 lg:hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 lg:dark:bg-zinc-950 lg:dark:hover:border-zinc-700"
          >
            <span className="block text-sm text-zinc-500 dark:text-zinc-400">{t.label}</span>
            <span className={`mt-0.5 block text-xl font-semibold tabular-nums ${t.warn && t.n > 0 ? "text-amber-600 dark:text-amber-400" : ""}`}>
              {t.n.toLocaleString("en-MY")}
            </span>
          </Link>
        ))}
      </nav>

      {waitingHosts.length > 0 && (
        <ul aria-label="Waiting for WATI" className="mb-5 flex flex-wrap gap-2">
          {waitingHosts.map((h) => (
            <li key={h.accountId}>
              <Link
                href="/admin/integrations#tiktok-dms"
                className="inline-flex min-h-9 items-center gap-2 rounded-full border border-amber-300 bg-amber-50 px-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-300"
              >
                <span className="font-medium">@{h.handle}</span>
                Waiting for WATI
              </Link>
            </li>
          ))}
        </ul>
      )}

      {groups.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-300 p-10 text-center text-sm text-zinc-500 dark:border-zinc-700">
          {waitingHosts.length > 0 ? (
            "No TikTok DMs yet."
          ) : (
            <>
              No TikTok DMs in this period.{" "}
              <Link href="/admin/integrations#tiktok-dms" className="font-medium text-blue-600 underline dark:text-blue-400">
                Integrations
              </Link>
            </>
          )}
        </div>
      ) : (
        <>
          {/* Phone: a card per day, a row per host. */}
          <div className="space-y-4 lg:hidden">
            {groups.map((g) => (
              <section key={g.day} className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                <h2 className="flex items-baseline justify-between gap-3 border-b border-zinc-100 px-4 py-3 text-sm font-semibold dark:border-zinc-800">
                  {dayLabel(g.day)}
                  <span className="font-normal tabular-nums text-zinc-500">
                    {g.dms} DM{g.dms === 1 ? "" : "s"} · {g.newDms} new
                  </span>
                </h2>
                <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {g.rows.map((r) => (
                    <li key={r.accountId}>
                      <Link href={href({ day: g.day, streamer: r.accountId })} className="block px-4 py-3 active:bg-zinc-50 dark:active:bg-zinc-800">
                        <span className="flex items-center gap-2 font-medium">
                          <TikTokMark className="h-6 w-6" />
                          <span className="min-w-0 flex-1 truncate">@{r.handle}</span>
                          <span aria-hidden="true" className="text-zinc-400">
                            ›
                          </span>
                        </span>
                        <dl className="mt-2 grid grid-cols-4 gap-2 text-sm">
                          {(
                            [
                              ["DMs", r.dms, ""],
                              ["New", r.newDms, ""],
                              ["Returning", r.returning, ""],
                              ["No reply", r.waiting, warn(r.waiting)],
                            ] as const
                          ).map(([label, n, tone]) => (
                            <div key={label}>
                              <dt className="text-xs text-zinc-500 dark:text-zinc-400">{label}</dt>
                              <dd className={`mt-0.5 font-semibold tabular-nums ${tone}`}>{n}</dd>
                            </div>
                          ))}
                        </dl>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>

          {/* Laptop: one table, a total row per day. */}
          <div className="hidden overflow-x-clip rounded-xl border border-zinc-200 bg-white lg:block dark:border-zinc-800 dark:bg-zinc-950">
            <table className="w-full text-sm">
              <thead className="sticky top-0 z-10 bg-zinc-50 text-left text-xs uppercase tracking-wider text-zinc-500 shadow-[0_1px_0_0_rgb(228_228_231)] dark:bg-zinc-900 dark:shadow-[0_1px_0_0_rgb(39_39_42)]">
                <tr>
                  <th className="px-3 py-2.5 font-medium">Live streamer</th>
                  <th className="px-3 py-2.5 text-right font-medium">DMs</th>
                  <th className="px-3 py-2.5 text-right font-medium">New</th>
                  <th className="px-3 py-2.5 text-right font-medium">Returning</th>
                  <th className="px-3 py-2.5 text-right font-medium">No reply yet</th>
                </tr>
              </thead>
              {groups.map((g) => (
                <tbody key={g.day}>
                  <tr className="border-t border-zinc-200 bg-zinc-50/70 font-semibold dark:border-zinc-800 dark:bg-zinc-900/60">
                    <th scope="rowgroup" className="px-3 py-2 text-left">
                      {dayLabel(g.day)}
                    </th>
                    <td className="px-3 py-2 text-right tabular-nums">{g.dms}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{g.newDms}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{g.returning}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{g.waiting}</td>
                  </tr>
                  {g.rows.map((r) => (
                    <tr key={r.accountId} className="border-t border-zinc-100 dark:border-zinc-900">
                      <td className="px-3 py-1.5">
                        <Link
                          href={href({ day: g.day, streamer: r.accountId })}
                          className="inline-flex min-h-9 items-center gap-2 font-medium hover:text-blue-600 dark:hover:text-blue-400"
                        >
                          <TikTokMark className="h-6 w-6" />@{r.handle}
                        </Link>
                      </td>
                      <td className={`${num} font-semibold`}>{r.dms}</td>
                      <td className={num}>{r.newDms}</td>
                      <td className={num}>{r.returning}</td>
                      <td className={`${num} ${warn(r.waiting)}`}>{r.waiting}</td>
                    </tr>
                  ))}
                </tbody>
              ))}
            </table>
          </div>
        </>
      )}
    </>
  );
}
