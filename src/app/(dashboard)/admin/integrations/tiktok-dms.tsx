"use client";

import Link from "next/link";
import { useState } from "react";
import { refreshEverywhere } from "@/app/actions/refresh-everywhere";
import { TikTokMark } from "@/components/channel-mark";
import { Sheet } from "@/components/mobile/sheet";
import { CopyUrl } from "./copy-url";
import { Label, Panel, Section, Stat, StatusPill, btn, field } from "./ui";
import { call } from "./wati-connections";

/**
 * TikTok DMs through WATI: one card per TikTok account, each with its own
 * webhook URL (WATI's TikTok webhook doesn't name the account, so the URL says
 * whose DMs they are). Below the cards: any other TikTok channel WATI has sent
 * DMs from, waiting to be linked to a handle.
 */

export type DmConnectorView = {
  id: string;
  accountId: string;
  handle: string;
  connectionName: string;
  webhookUrl: string;
  isActive: boolean;
  /** "5m ago", worked out on the server. Null = WATI hasn't called this URL yet. */
  lastEventAgo: string | null;
  lastDmAgo: string | null;
  dmsToday: number;
  newToday: number;
  waiting: number;
};

export type DmChannelView = {
  id: string;
  connectionName: string;
  label: string | null;
  channelId: string;
  accountId: string | null;
  lastSeenAgo: string;
  dmsToday: number;
};

type Handle = { id: string; handle: string };
type WatiAccount = { id: string; name: string };

export function TikTokDms({
  connectors,
  channels,
  handles,
  watiAccounts,
}: {
  connectors: DmConnectorView[];
  channels: DmChannelView[];
  handles: Handle[];
  watiAccounts: WatiAccount[];
}) {
  const [open, setOpen] = useState<DmConnectorView | "new" | null>(null);
  const taken = new Set(connectors.map((c) => c.accountId));
  const free = handles.filter((h) => !taken.has(h.id));
  const canAdd = free.length > 0 && watiAccounts.length > 0;

  return (
    <Section
      id="tiktok-dms"
      title="TikTok DMs"
      meta={connectors.length ? `${connectors.length} account${connectors.length === 1 ? "" : "s"}` : undefined}
      action={
        canAdd ? (
          <button type="button" onClick={() => setOpen("new")} className={btn.secondary}>
            + Add account
          </button>
        ) : undefined
      }
    >
      <div className="space-y-4">
        {connectors.length > 0 ? (
          <div className="grid gap-4 xl:grid-cols-2">
            {connectors.map((c) => (
              <ConnectorCard key={c.id} c={c} onEdit={() => setOpen(c)} />
            ))}
          </div>
        ) : (
          channels.length === 0 && (
            <button
              type="button"
              onClick={() => setOpen("new")}
              disabled={!canAdd}
              className="flex min-h-16 w-full items-center justify-center rounded-xl border border-dashed border-zinc-300 px-4 text-sm text-zinc-500 active:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-400 dark:active:bg-zinc-900"
            >
              No TikTok account connected
            </button>
          )
        )}
        {channels.length > 0 && <OtherChannels channels={channels} handles={handles} />}
        {watiAccounts.length > 0 && <InWati connectors={connectors} />}
      </div>

      <Sheet open={open !== null} onClose={() => setOpen(null)} title={open === "new" ? "Add TikTok account" : open ? `@${open.handle}` : ""}>
        {open === "new" && <AddForm handles={free} watiAccounts={watiAccounts} onDone={() => setOpen(null)} />}
        {open !== null && open !== "new" && <EditForm key={open.id} c={open} onDone={() => setOpen(null)} />}
      </Sheet>
    </Section>
  );
}

function ConnectorCard({ c, onEdit }: { c: DmConnectorView; onEdit: () => void }) {
  const state = !c.isActive ? "off" : c.lastEventAgo ? "connected" : "waiting";
  return (
    <Panel className="flex min-w-0 flex-col">
      <div className="flex items-start justify-between gap-3 border-b border-zinc-100 px-4 py-3 dark:border-zinc-800">
        <div className="flex min-w-0 items-start gap-3">
          <TikTokMark />
          <div className="min-w-0">
            <div className="break-words font-semibold">@{c.handle}</div>
            <div className="mt-1">
              <StatusPill tone={state === "connected" ? "ok" : state === "waiting" ? "warn" : "off"}>
                {state === "connected" ? `Connected · ${c.lastEventAgo}` : state === "waiting" ? "Waiting for WATI" : "Off"}
              </StatusPill>
            </div>
          </div>
        </div>
        <button type="button" onClick={onEdit} aria-label={`Edit @${c.handle}`} className={btn.secondary}>
          Edit
        </button>
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-b border-zinc-100 px-4 py-3 dark:border-zinc-800 sm:grid-cols-4">
        <Stat label="DMs today" value={c.dmsToday} />
        <Stat label="New today" value={c.newToday} />
        <Stat label="No reply yet" value={c.waiting} tone={c.waiting > 0 ? "warn" : undefined} />
        <Stat label="Last DM" value={c.lastDmAgo ?? "None yet"} />
      </dl>

      <div className="flex-1 space-y-4 px-4 py-4">
        <CopyUrl url={c.webhookUrl} />
        {state === "waiting" && (
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-zinc-500 dark:text-zinc-400">Channel</dt>
            <dd>TikTok</dd>
            <dt className="text-zinc-500 dark:text-zinc-400">Account</dt>
            <dd className="break-words">{c.handle}</dd>
            <dt className="text-zinc-500 dark:text-zinc-400">Events</dt>
            <dd>Message Received, Session Message Sent</dd>
          </dl>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-zinc-100 px-4 py-1.5 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
        <span className="truncate">{c.connectionName}</span>
        <Link
          href={`/admin/whatsapp?ch=tiktok&view=chats&streamer=${c.accountId}`}
          className="inline-flex min-h-9 shrink-0 items-center text-sm font-medium text-blue-600 dark:text-blue-400"
        >
          Chats ›
        </Link>
      </div>
    </Panel>
  );
}

function AddForm({ handles, watiAccounts, onDone }: { handles: Handle[]; watiAccounts: WatiAccount[]; onDone: () => void }) {
  const [accountId, setAccountId] = useState("");
  const [connectionId, setConnectionId] = useState(watiAccounts[0]?.id ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const r = await call("/api/admin/wati/tiktok-connectors", { accountId, connectionId });
    if (!r.ok) {
      setErr(r.error ?? "Couldn't save.");
      setBusy(false);
      return;
    }
    await refreshEverywhere();
    onDone();
  }

  return (
    <form onSubmit={save} className="space-y-4 pb-2">
      <div>
        <label htmlFor="dm-handle">
          <Label>TikTok account</Label>
        </label>
        <select id="dm-handle" value={accountId} onChange={(e) => setAccountId(e.target.value)} required className={field}>
          <option value="">Choose</option>
          {handles.map((h) => (
            <option key={h.id} value={h.id}>
              @{h.handle}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="dm-wati">
          <Label>WATI account</Label>
        </label>
        <select id="dm-wati" value={connectionId} onChange={(e) => setConnectionId(e.target.value)} required className={field}>
          {watiAccounts.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </select>
      </div>
      {err && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {err}
        </p>
      )}
      <button type="submit" disabled={busy || !accountId || !connectionId} className={`${btn.primary} w-full`}>
        {busy ? "Adding…" : "Add"}
      </button>
    </form>
  );
}

function EditForm({ c, onDone }: { c: DmConnectorView; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [confirmRotate, setConfirmRotate] = useState(false);

  async function change(body: unknown) {
    setBusy(true);
    setErr(null);
    const r = await call(`/api/admin/wati/tiktok-connectors/${c.id}`, body);
    if (!r.ok) {
      setErr(r.error ?? "Couldn't save.");
      setBusy(false);
      return;
    }
    await refreshEverywhere();
    onDone();
  }

  return (
    <div className="space-y-3 pb-2">
      <button type="button" disabled={busy} onClick={() => change({ isActive: !c.isActive })} className={`${btn.secondary} w-full`}>
        {c.isActive ? "Turn off" : "Turn on"}
      </button>
      {confirmRotate ? (
        <div className="space-y-2">
          <p className="text-sm text-zinc-600 dark:text-zinc-300">The current URL stops working. Paste the new one into WATI.</p>
          <div className="flex gap-2">
            <button type="button" onClick={() => change({ action: "rotate-key" })} disabled={busy} className={`${btn.danger} flex-1`}>
              Change URL
            </button>
            <button type="button" onClick={() => setConfirmRotate(false)} className={`${btn.secondary} flex-1`}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button type="button" disabled={busy} onClick={() => setConfirmRotate(true)} className={`${btn.secondary} w-full`}>
          New webhook URL
        </button>
      )}
      {err && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {err}
        </p>
      )}
    </div>
  );
}

/** Ask WATI which TikTok accounts are connected there now, and whether each has a card here. */
function InWati({ connectors }: { connectors: DmConnectorView[] }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [found, setFound] = useState<{ id: string; name: string; expired: boolean }[] | null>(null);
  const added = new Set(connectors.map((c) => c.handle.toLowerCase()));

  async function check() {
    setBusy(true);
    setErr(null);
    setFound(null);
    try {
      const res = await fetch("/api/admin/wati/tiktok-accounts", { method: "POST" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) setErr(json.error ?? `Failed (${res.status}).`);
      else setFound(json.accounts);
    } catch {
      setErr("Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={check} disabled={busy} className={btn.secondary}>
          {busy ? "Checking WATI…" : "TikTok accounts in WATI"}
        </button>
        {err && (
          <span role="alert" className="text-sm text-red-600 dark:text-red-400">
            {err}
          </span>
        )}
        {found?.length === 0 && (
          <span role="status" className="text-sm text-zinc-500 dark:text-zinc-400">
            None in WATI
          </span>
        )}
      </div>
      {found && found.length > 0 && (
        <Panel>
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {found.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <span className="min-w-0 truncate font-medium">@{a.name}</span>
                {a.expired ? (
                  <StatusPill tone="bad">Reconnect in WATI</StatusPill>
                ) : added.has(a.name.toLowerCase()) ? (
                  <StatusPill tone="ok">Added</StatusPill>
                ) : (
                  <StatusPill tone="warn">Not added</StatusPill>
                )}
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}

/** TikTok channels without their own card: pick the handle their DMs count for. */
function OtherChannels({ channels, handles }: { channels: DmChannelView[]; handles: Handle[] }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function link(id: string, accountId: string) {
    setBusy(id);
    setErr(null);
    const r = await call("/api/admin/wati/tiktok-channels", { id, accountId: accountId || null });
    if (!r.ok) setErr(r.error ?? "Couldn't save.");
    else await refreshEverywhere();
    setBusy(null);
  }

  return (
    <Panel>
      <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
        {channels.map((c) => (
          <li key={c.id} className="flex flex-col gap-3 px-4 py-3 lg:flex-row lg:items-center lg:gap-4">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <TikTokMark />
              <div className="min-w-0">
                <div className="truncate font-medium">{c.label ? `@${c.label}` : "Another TikTok account"}</div>
                <div className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                  {c.connectionName} · last DM {c.lastSeenAgo}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <StatusPill tone={c.dmsToday > 0 ? "ok" : "off"}>{c.dmsToday} today</StatusPill>
              <label className="sr-only" htmlFor={`dm-${c.id}`}>
                Handle for {c.label ?? "this TikTok account"}
              </label>
              <select
                id={`dm-${c.id}`}
                value={c.accountId ?? ""}
                disabled={busy === c.id}
                onChange={(e) => link(c.id, e.target.value)}
                className={`h-11 min-w-0 flex-1 rounded-lg border bg-white px-3 text-base lg:h-9 lg:w-56 lg:flex-none lg:text-sm dark:bg-zinc-950 ${
                  c.accountId
                    ? "border-zinc-300 dark:border-zinc-700"
                    : "border-amber-400 text-amber-800 dark:border-amber-700 dark:text-amber-300"
                }`}
              >
                <option value="">Not linked</option>
                {handles.map((h) => (
                  <option key={h.id} value={h.id}>
                    @{h.handle}
                  </option>
                ))}
              </select>
            </div>
          </li>
        ))}
      </ul>
      {err && (
        <p role="alert" className="border-t border-zinc-100 px-4 py-2 text-sm text-red-600 dark:border-zinc-800">
          {err}
        </p>
      )}
    </Panel>
  );
}
