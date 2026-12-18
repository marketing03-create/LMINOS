"use client";

import { useState } from "react";
import { refreshEverywhere } from "@/app/actions/refresh-everywhere";
import { WhatsAppMark } from "@/components/channel-mark";
import { CopyUrl } from "./copy-url";
import { fmtPhone } from "./lead-routing";
import { Setup } from "./setup";
import { BlockHead, Label, Stat, StatusPill, btn, field } from "./ui";

/**
 * WhatsApp (WATI): one account's block — status, customers, the webhook URL to
 * paste into WATI, the API check and the daily cross-check — its edit form, and
 * "cross-check a day". Placed by streamer-cards.tsx.
 *
 * The API token never comes back to the page (`hasToken` only), so the edit
 * form's token field is always blank and blank means "keep the saved one".
 */

export type WatiConnectionView = {
  id: string;
  name: string;
  webhookUrl: string;
  apiEndpoint: string | null;
  hasToken: boolean;
  isActive: boolean;
  lastEventAt: string | null;
  /** "8m ago", worked out on the server — a clock read here would differ
   *  between the server render and hydration and break it. */
  lastEventAgo: string | null;
  repliesTracked: boolean;
  /** Median minutes to first CS reply, today's leads. Null = none replied yet. */
  replyMedianToday: number | null;
  contacts: number;
  contactsToday: number;
  /** Today's chats per number (customers who wrote today) and how many were new. */
  today: { number: string | null; chats: number; newChats: number }[];
  /** Business numbers seen on this account (digits). */
  numbers: string[];
  /** Last message a customer sent: "5m ago", worked out on the server. */
  lastCustomerAgo: string | null;
  lastCustomerHours: number | null;
  /** The last week's cross-checks with WATI, newest first. */
  checks: CrossCheckView[];
};

export type CrossCheckView = {
  day: string;
  watiCustomers: number;
  found: number;
  /** Chats WATI had and TT Stars didn't; `added` = healed from WATI's history. */
  missing: { last4: string; name: string | null; at: string; number: string; added?: boolean }[];
  notCustomers: number;
  unchecked: number;
  /** Mass-synced contacts the check skipped (WhatsApp Business App sync), to double-check in WATI. */
  skipped: number;
  skippedInfo: {
    bursts: { hour: string; count: number }[];
    sample: { phone: string; name: string | null; at: string }[];
  } | null;
  error: string | null;
  checkedAgo: string;
};

/** A handle and every WATI account + number its leads arrive on (can be several). */
export type HandleLinkView = {
  accountId: string;
  handle: string;
  code: string | null;
  autoFillTotalLeads: boolean;
  /** channelPhone null = any number on that account. */
  links: { connectionId: string; channelPhone: string | null }[];
};

function fmtReply(m: number): string {
  if (m < 1) return "<1 min";
  if (m < 60) return `${Math.round(m)} min`;
  const h = Math.floor(m / 60);
  return `${h}h ${Math.round(m % 60)}m`;
}

export async function call(url: string, body: unknown): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.ok === false) {
      return { ok: false, error: json.error ?? `Failed (${res.status}).` };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "Check your connection and try again." };
  }
}

const digits = (p: string | null) => (p ?? "").replace(/\D/g, "");

/**
 * One WATI account: status, today's numbers, then its setup (webhook URL, API,
 * daily check). In a streamer's card `handle` limits today's counts to the
 * numbers routed to them; without it, the account belongs to nobody yet.
 */
export function AccountBlock({
  c,
  handle,
  handles,
  onEdit,
  children,
}: {
  c: WatiConnectionView;
  handle?: HandleLinkView;
  handles: HandleLinkView[];
  onEdit: () => void;
  /** Shown between the counts and the setup (the streamer's WhatsApp numbers). */
  children?: React.ReactNode;
}) {
  const [test, setTest] = useState<{ busy: boolean; msg: string | null; ok: boolean }>({
    busy: false,
    msg: null,
    ok: false,
  });

  const state = !c.isActive ? "off" : c.lastEventAt ? "connected" : "waiting";
  // These two are worked out per account: with another streamer on it, they're nobody's own.
  const shared = !!handle && handles.some((h) => h.accountId !== handle.accountId && h.links.some((l) => l.connectionId === c.id));
  const reply = !shared && c.repliesTracked && c.replyMedianToday !== null ? fmtReply(c.replyMedianToday) : null;
  const quiet = c.lastCustomerHours === null || c.lastCustomerHours > 3;
  const latest = c.checks[0];

  const links = (h: HandleLinkView) => h.links.filter((l) => l.connectionId === c.id);
  // A link without a number takes every number on the account.
  const covers = (ls: HandleLinkView["links"], number: string | null) =>
    ls.some((l) => !l.channelPhone || digits(l.channelPhone) === digits(number));
  const today = handle ? c.today.filter((n) => covers(links(handle), n.number)) : c.today;
  // Numbers with chats today that no streamer is linked to: they count for nobody.
  const routed = handles.flatMap(links);
  const unrouted = routed.length > 0 ? c.today.filter((n) => !covers(routed, n.number)) : [];

  async function runTest() {
    setTest({ busy: true, msg: null, ok: false });
    const r = await call(`/api/admin/wati/${c.id}`, { action: "test" });
    setTest({ busy: false, ok: r.ok, msg: r.ok ? "API works" : (r.error ?? "Failed") });
  }

  return (
    <div className="space-y-4">
      <BlockHead
        mark={<WhatsAppMark className="h-7 w-7" />}
        title="WhatsApp"
        sub={c.name}
        action={
          <button type="button" onClick={onEdit} aria-label={`Edit ${c.name}`} className={btn.secondary}>
            Edit
          </button>
        }
      >
        <StatusPill tone={state === "connected" ? "ok" : state === "waiting" ? "warn" : "off"}>
          {state === "connected" ? `Connected · ${c.lastEventAgo}` : state === "waiting" ? "Waiting for WATI" : "Off"}
        </StatusPill>
        {state !== "off" && !c.repliesTracked && <StatusPill tone="warn">Replies not tracked</StatusPill>}
      </BlockHead>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
        <Stat label="Chats today" value={today.reduce((s, n) => s + n.chats, 0)} />
        <Stat label="New today" value={today.reduce((s, n) => s + n.newChats, 0)} />
        <Stat
          label="Last customer"
          value={shared ? "—" : (c.lastCustomerAgo ?? "None yet")}
          tone={quiet && !shared ? "warn" : undefined}
        />
        <Stat label="Median reply" value={reply ?? "—"} tone={reply ? "accent" : undefined} />
      </dl>

      {children}

      {(handle ? unrouted : today).length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {(handle ? unrouted : today).map((n) => (
            <StatusPill key={n.number ?? "unknown"} tone="warn">
              {n.number ? fmtPhone(n.number) : "Unknown number"} · {n.chats} chat{n.chats === 1 ? "" : "s"} not linked
            </StatusPill>
          ))}
        </div>
      )}

      <Setup open={state === "waiting"}>
        <CopyUrl url={c.webhookUrl} />

        <div>
          <Label>API</Label>
          <div className="flex flex-wrap items-center gap-2">
            {c.hasToken && c.apiEndpoint ? (
              <>
                <span className="text-sm text-zinc-700 dark:text-zinc-300">Token saved</span>
                <button type="button" onClick={runTest} disabled={test.busy} className={btn.secondary}>
                  {test.busy ? "Testing…" : "Test API"}
                </button>
              </>
            ) : (
              <StatusPill tone="warn">No API token</StatusPill>
            )}
            {test.msg && (
              <span
                role="status"
                className={`text-sm ${test.ok ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}
              >
                {test.msg}
              </span>
            )}
          </div>
        </div>

        {latest && (
          <div>
            <Label>Chats vs WATI</Label>
            <CheckSummary check={latest} />
            <details className="group mt-2">
              <summary className="inline-flex min-h-9 cursor-pointer list-none items-center gap-1 text-sm font-medium text-blue-600 dark:text-blue-400 [&::-webkit-details-marker]:hidden">
                Last {c.checks.length} day{c.checks.length === 1 ? "" : "s"}
                <span aria-hidden="true" className="transition-transform group-open:rotate-90">
                  ›
                </span>
              </summary>
              <CrossCheckList checks={c.checks} />
            </details>
          </div>
        )}
      </Setup>
    </div>
  );
}

export function ConnectionForm({
  existing,
  onDone,
}: {
  existing: WatiConnectionView | null;
  onDone: () => void;
}) {
  const [name, setName] = useState(existing?.name ?? "");
  const [endpoint, setEndpoint] = useState(existing?.apiEndpoint ?? "");
  const [token, setToken] = useState("");
  const [isActive, setIsActive] = useState(existing?.isActive ?? true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [confirmRotate, setConfirmRotate] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const r = existing
      ? await call(`/api/admin/wati/${existing.id}`, {
          name,
          apiEndpoint: endpoint,
          apiToken: token,
          isActive,
        })
      : await call("/api/admin/wati", { name, apiEndpoint: endpoint, apiToken: token });
    if (!r.ok) {
      setErr(r.error ?? "Couldn't save.");
      setBusy(false);
      return;
    }
    await refreshEverywhere();
    onDone();
  }

  async function rotate() {
    if (!existing) return;
    setBusy(true);
    setErr(null);
    const r = await call(`/api/admin/wati/${existing.id}`, { action: "rotate-key" });
    if (!r.ok) {
      setErr(r.error ?? "Couldn't change the URL.");
      setBusy(false);
      return;
    }
    await refreshEverywhere();
    onDone();
  }

  return (
    <form onSubmit={save} className="space-y-4 pb-2">
      <div>
        <label htmlFor="wati-name">
          <Label>Name</Label>
        </label>
        <input
          id="wati-name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
          placeholder="WATI 1"
          required
          className={field}
        />
      </div>
      <div>
        <label htmlFor="wati-endpoint">
          <Label>API endpoint</Label>
        </label>
        <input
          id="wati-endpoint"
          type="url"
          inputMode="url"
          autoComplete="off"
          value={endpoint}
          onChange={(e) => setEndpoint(e.target.value)}
          placeholder="https://live-mt-server.wati.io/123456"
          className={field}
        />
      </div>
      <div>
        <label htmlFor="wati-token">
          <Label>Access token</Label>
        </label>
        <input
          id="wati-token"
          type="password"
          autoComplete="off"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          placeholder={existing?.hasToken ? "Saved" : "Bearer eyJ…"}
          className={field}
        />
      </div>

      {existing && (
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="h-5 w-5"
          />
          On
        </label>
      )}

      {err && (
        <p role="status" className="text-sm text-red-600 dark:text-red-400">
          {err}
        </p>
      )}

      <button type="submit" disabled={busy || !name.trim()} className={`${btn.primary} w-full`}>
        {busy ? "Saving…" : existing ? "Save" : "Add"}
      </button>

      {existing && (
        <div className="border-t border-zinc-200 pt-4 dark:border-zinc-800">
          {confirmRotate ? (
            <div className="space-y-2">
              <p className="text-sm text-zinc-600 dark:text-zinc-300">
                The current URL stops working. Paste the new one into WATI.
              </p>
              <div className="flex gap-2">
                <button type="button" onClick={rotate} disabled={busy} className={`${btn.danger} flex-1`}>
                  Change URL
                </button>
                <button type="button" onClick={() => setConfirmRotate(false)} className={`${btn.secondary} flex-1`}>
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirmRotate(true)} className={`${btn.secondary} w-full`}>
              New webhook URL
            </button>
          )}
        </div>
      )}
    </form>
  );
}

const checkDayFmt = new Intl.DateTimeFormat("en-MY", {
  timeZone: "UTC", // `day` is already a calendar date
  weekday: "short",
  day: "numeric",
  month: "short",
});
const missingAtFmt = new Intl.DateTimeFormat("en-MY", {
  timeZone: "Asia/Kuala_Lumpur",
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});
const dayLabel = (day: string) => checkDayFmt.format(new Date(`${day}T00:00:00Z`));

/** The latest cross-check's verdict, one line. */
function CheckSummary({ check }: { check: CrossCheckView }) {
  if (check.error) {
    return (
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-medium">{dayLabel(check.day)}</span>
        <StatusPill tone="warn">Couldn&apos;t run</StatusPill>
      </div>
    );
  }
  const n = check.missing.filter((m) => !m.added).length;
  const added = check.missing.length - n;
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="font-medium">{dayLabel(check.day)}</span>
      <span className="tabular-nums text-zinc-600 dark:text-zinc-300">
        WATI {check.watiCustomers} · TT Stars {check.found}
      </span>
      {n > 0 ? <StatusPill tone="bad">{n} missing</StatusPill> : <StatusPill tone="ok">Match</StatusPill>}
      {added > 0 && <StatusPill tone="ok">{added} added from WATI</StatusPill>}
      {check.skipped > 0 && <StatusPill tone="warn">{check.skipped.toLocaleString("en-MY")} mass-synced skipped</StatusPill>}
    </div>
  );
}

/** The last week of cross-checks, with the missing customers listed. */
function CrossCheckList({ checks }: { checks: CrossCheckView[] }) {
  return (
    <ul className="mt-2 divide-y divide-zinc-100 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
      {checks.map((k) => (
        <li key={k.day} className="px-3 py-2.5 text-sm">
          <div className="flex items-baseline justify-between gap-3">
            <span className="font-medium">{dayLabel(k.day)}</span>
            {k.error ? (
              <span className="text-right text-zinc-500">{k.error}</span>
            ) : (
              <span className="text-right tabular-nums">
                WATI {k.watiCustomers} · TT Stars {k.found}{" "}
                {k.missing.some((m) => !m.added) ? (
                  <span className="font-semibold text-red-600 dark:text-red-400">
                    · {k.missing.filter((m) => !m.added).length} missing
                  </span>
                ) : (
                  <span className="text-emerald-600 dark:text-emerald-400">✓</span>
                )}
              </span>
            )}
          </div>
          {!k.error && (k.notCustomers > 0 || k.unchecked > 0) && (
            <div className="mt-0.5 text-xs text-zinc-500">
              {k.notCustomers > 0 && `${k.notCustomers} other active WATI contact${k.notCustomers === 1 ? "" : "s"}, no chat that day on these numbers`}
              {k.notCustomers > 0 && k.unchecked > 0 && " · "}
              {k.unchecked > 0 && "some contacts not checked (too many at once, e.g. a contact import)"}
            </div>
          )}
          {k.missing.length > 0 && (
            <ul className="mt-2 space-y-1">
              {k.missing.map((m, i) => (
                <li
                  key={`${m.last4}-${i}`}
                  className={`rounded-md px-2.5 py-1.5 text-xs ${
                    m.added
                      ? "bg-emerald-50 text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300"
                      : "bg-red-50 text-red-900 dark:bg-red-950/30 dark:text-red-300"
                  }`}
                >
                  <span className="font-mono">•••• {m.last4}</span>
                  {m.name ? ` · ${m.name}` : ""} · {missingAtFmt.format(new Date(m.at))} · to …{m.number}
                  {m.added ? " · added from WATI" : ""}
                </li>
              ))}
            </ul>
          )}
          {!k.error && k.skipped > 0 && <SkippedList k={k} />}
          <div className="mt-0.5 text-xs text-zinc-400">Checked {k.checkedAgo}</div>
        </li>
      ))}
    </ul>
  );
}

/** "2026-11-05 16:00" (Malaysia hour) → "5 Nov, 4–5 pm". */
function burstLabel(hour: string): string {
  const t = new Date(`${hour.replace(" ", "T")}:00+08:00`);
  const h = (d: Date) => burstHourFmt.format(d).replace(/\s?[ap]m$/i, "");
  const end = new Date(t.getTime() + 3_600_000);
  return `${burstDayFmt.format(t)}, ${h(t)}–${burstHourFmt.format(end).toLowerCase()}`;
}
const burstDayFmt = new Intl.DateTimeFormat("en-MY", { timeZone: "Asia/Kuala_Lumpur", day: "numeric", month: "short" });
const burstHourFmt = new Intl.DateTimeFormat("en-MY", { timeZone: "Asia/Kuala_Lumpur", hour: "numeric", hour12: true });

/** The mass-synced contacts a check skipped: when the syncs happened, and the numbers to look up in WATI. */
function SkippedList({ k }: { k: CrossCheckView }) {
  const info = k.skippedInfo;
  return (
    <details className="group/skip mt-2 rounded-md bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-300">
      <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between gap-2 font-medium [&::-webkit-details-marker]:hidden">
        <span>
          {k.skipped.toLocaleString("en-MY")} mass-synced contact{k.skipped === 1 ? "" : "s"} skipped
          {info?.bursts.length === 1 ? ` · ${burstLabel(info.bursts[0].hour)}` : info?.bursts.length ? ` · ${info.bursts.length} sync hours` : ""}
        </span>
        <span aria-hidden="true" className="transition-transform group-open/skip:rotate-90">
          ›
        </span>
      </summary>
      {info && (
        <>
          {info.bursts.length > 1 && (
            <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 tabular-nums">
              {info.bursts.map((b) => (
                <li key={b.hour}>
                  {burstLabel(b.hour)}: {b.count.toLocaleString("en-MY")}
                </li>
              ))}
            </ul>
          )}
          <ul className="mt-1.5 max-h-72 space-y-0.5 overflow-y-auto">
            {info.sample.map((s) => (
              <li key={s.phone} className="flex flex-wrap gap-x-2">
                <span className="select-all font-mono">{/^\d+$/.test(s.phone) ? fmtPhone(s.phone) : s.phone}</span>
                {s.name && <span>{s.name}</span>}
                <span className="text-amber-700/80 dark:text-amber-400/80">{missingAtFmt.format(new Date(s.at))}</span>
              </li>
            ))}
          </ul>
          {k.skipped > info.sample.length && (
            <div className="mt-1 text-amber-700/80 dark:text-amber-400/80">
              Newest {info.sample.length} of {k.skipped.toLocaleString("en-MY")}
            </div>
          )}
        </>
      )}
    </details>
  );
}

/** Run the cross-check now, for a chosen day (default: yesterday). */
export function CrossCheckRun({ yesterday }: { yesterday: string }) {
  const [day, setDay] = useState(yesterday);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function run() {
    setBusy(true);
    setMsg(null);
    const r = await call("/api/admin/wati/check", { day });
    setBusy(false);
    if (r.ok) {
      setMsg({ ok: true, text: "Checked ✓" });
      void refreshEverywhere();
    } else {
      setMsg({ ok: false, text: r.error ?? "The check failed." });
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm text-zinc-500 dark:text-zinc-400">Cross-check a day</span>
      <input
        type="date"
        aria-label="Cross-check day"
        value={day}
        max={yesterday}
        onChange={(e) => setDay(e.target.value)}
        disabled={busy}
        className={field.replace("w-full", "w-44")}
      />
      <button type="button" onClick={run} disabled={busy || !day} className={btn.secondary}>
        {busy ? "Checking WATI…" : "Check now"}
      </button>
      {msg && (
        <span
          role="status"
          className={`text-sm ${msg.ok ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}
        >
          {msg.text}
        </span>
      )}
    </div>
  );
}
