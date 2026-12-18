"use client";

import Link from "next/link";
import { useState } from "react";
import { TikTokMark, WhatsAppMark } from "@/components/channel-mark";
import { Sheet } from "@/components/mobile/sheet";
import { DriveBlock, type DriveHandleView } from "./drive-setup";
import { NumberChips, RoutingForm } from "./lead-routing";
import { SheetBlock, type SheetReportView } from "./sheet-reports";
import {
  AddForm,
  ConnectorBlock,
  EditForm,
  InWati,
  OtherChannels,
  type DmChannelView,
  type DmConnectorView,
} from "./tiktok-dms";
import { BlockHead, Label, Panel, Section, StatusPill, btn } from "./ui";
import {
  AccountBlock,
  ConnectionForm,
  CrossCheckRun,
  type HandleLinkView,
  type WatiConnectionView,
} from "./wati-connections";

/**
 * One card per live streamer with everything connected for them: WhatsApp (their
 * WATI account and numbers), TikTok DMs, Google Sheet and Google Drive. Below:
 * WATI accounts and TikTok channels that belong to no streamer yet.
 */

type Open =
  | { kind: "account"; c: WatiConnectionView | null }
  | { kind: "routing"; h: HandleLinkView }
  | { kind: "dm-add"; h: HandleLinkView }
  | { kind: "dm-edit"; c: DmConnectorView };

function sheetTitle(o: Open | null): string {
  switch (o?.kind) {
    case "account":
      return o.c?.name ?? "Add WATI account";
    case "routing":
      return `WhatsApp · @${o.h.handle}`;
    case "dm-add":
      return `TikTok DM · @${o.h.handle}`;
    case "dm-edit":
      return `TikTok DM · @${o.c.handle}`;
    default:
      return "";
  }
}

export function StreamerCards({
  connections,
  handles,
  yesterday,
  connectors,
  channels,
  sheets,
  drives,
}: {
  connections: WatiConnectionView[];
  handles: HandleLinkView[];
  /** Malaysia's yesterday, YYYY-MM-DD — the cross-check's default day. */
  yesterday: string;
  /** Null = TikTok DMs couldn't load. */
  connectors: DmConnectorView[] | null;
  channels: DmChannelView[];
  sheets: SheetReportView[] | null;
  /** Null = Google Drive isn't connected. */
  drives: DriveHandleView[] | null;
}) {
  const [open, setOpen] = useState<Open | null>(null);
  const close = () => setOpen(null);

  const isSetUp = (h: HandleLinkView) => h.links.length > 0 || !!connectors?.some((c) => c.accountId === h.accountId);
  const ordered = [...handles.filter(isSetUp), ...handles.filter((h) => !isSetUp(h))];
  const used = new Set(handles.flatMap((h) => h.links.map((l) => l.connectionId)));
  const spare = connections.filter((c) => !used.has(c.id));
  const active = connections.filter((c) => c.isActive).map((c) => ({ id: c.id, name: c.name }));

  return (
    <Section
      id="streamers"
      title="Live streamers"
      meta={`${handles.length}`}
      action={
        <button type="button" onClick={() => setOpen({ kind: "account", c: null })} className={btn.secondary}>
          + Add WATI account
        </button>
      }
    >
      <div className="space-y-4">
        {ordered.map((h) => (
          <StreamerCard
            key={h.accountId}
            h={h}
            setUp={isSetUp(h)}
            handles={handles}
            connections={connections}
            connector={connectors === null ? undefined : (connectors.find((c) => c.accountId === h.accountId) ?? null)}
            sheet={sheets?.find((s) => s.accountId === h.accountId)}
            drive={drives?.find((d) => d.accountId === h.accountId)}
            onOpen={setOpen}
          />
        ))}

        {(spare.length > 0 || channels.length > 0) && (
          <div className="space-y-4 pt-4">
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Not linked to a card</h3>
            {spare.map((c) => (
              <Panel key={c.id} className="p-4">
                <AccountBlock c={c} handles={handles} onEdit={() => setOpen({ kind: "account", c })} />
              </Panel>
            ))}
            {channels.length > 0 && (
              <OtherChannels channels={channels} handles={handles.map((h) => ({ id: h.accountId, handle: h.handle }))} />
            )}
          </div>
        )}

        {connections.length > 0 && (
          <div className="space-y-3 pt-2">
            <CrossCheckRun yesterday={yesterday} />
            {connectors && active.length > 0 && <InWati connectors={connectors} />}
          </div>
        )}
      </div>

      <Sheet open={open !== null} onClose={close} title={sheetTitle(open)}>
        {open?.kind === "account" && <ConnectionForm key={open.c?.id ?? "new"} existing={open.c} onDone={close} />}
        {open?.kind === "routing" && (
          <RoutingForm key={open.h.accountId} h={open.h} connections={connections} onDone={close} />
        )}
        {open?.kind === "dm-add" && (
          <AddForm
            key={open.h.accountId}
            handle={open.h}
            watiAccounts={active}
            suggested={open.h.links[0]?.connectionId ?? null}
            onDone={close}
          />
        )}
        {open?.kind === "dm-edit" && <EditForm key={open.c.id} c={open.c} onDone={close} />}
      </Sheet>
    </Section>
  );
}

function StreamerCard({
  h,
  setUp,
  handles,
  connections,
  connector,
  sheet,
  drive,
  onOpen,
}: {
  h: HandleLinkView;
  /** Has WhatsApp or TikTok DMs. The others start folded. */
  setUp: boolean;
  handles: HandleLinkView[];
  connections: WatiConnectionView[];
  /** Null = not connected; undefined = couldn't load. */
  connector: DmConnectorView | null | undefined;
  sheet: SheetReportView | undefined;
  drive: DriveHandleView | undefined;
  onOpen: (o: Open) => void;
}) {
  const [shown, setShown] = useState(setUp);
  const accounts = [...new Set(h.links.map((l) => l.connectionId))].flatMap(
    (id) => connections.find((c) => c.id === id) ?? []
  );
  const body = `streamer-${h.accountId}`;
  const editNumbers = (
    <button
      type="button"
      onClick={() => onOpen({ kind: "routing", h })}
      disabled={connections.length === 0}
      aria-label={`${h.links.length ? "Edit numbers" : "Link WhatsApp"} for @${h.handle}`}
      className={btn.secondary}
    >
      {h.links.length ? "Edit numbers" : "Link"}
    </button>
  );

  return (
    <Panel className="overflow-hidden">
      <h3>
        <button
          type="button"
          onClick={() => setShown((v) => !v)}
          aria-expanded={shown}
          aria-controls={body}
          className={`flex min-h-14 w-full items-center gap-3 bg-zinc-50 px-4 py-3 text-left active:bg-zinc-100 dark:bg-zinc-900 dark:active:bg-zinc-800 ${
            shown ? "border-b border-zinc-200 dark:border-zinc-800" : ""
          }`}
        >
          <span className="min-w-0 flex-1 break-words text-base font-semibold">@{h.handle}</span>
          {!setUp && <StatusPill tone="off">Not set up</StatusPill>}
          <span
            aria-hidden="true"
            className={`text-lg leading-none text-zinc-400 transition-transform ${shown ? "rotate-90" : ""}`}
          >
            ›
          </span>
        </button>
      </h3>

      <div id={body} hidden={!shown}>
        <div className="grid divide-y divide-zinc-200 lg:grid-cols-2 lg:divide-x lg:divide-y-0 dark:divide-zinc-800">
          {/* min-w-0: a grid item otherwise grows to its longest line (the webhook URL). */}
          <div className="min-w-0 space-y-6 p-4">
            {accounts.length === 0 ? (
              <BlockHead mark={<WhatsAppMark className="h-7 w-7" />} title="WhatsApp" action={editNumbers}>
                <StatusPill tone="off">Not linked</StatusPill>
              </BlockHead>
            ) : (
              accounts.map((c, i) => (
                <AccountBlock
                  key={c.id}
                  c={c}
                  handle={h}
                  handles={handles}
                  onEdit={() => onOpen({ kind: "account", c })}
                >
                  <div>
                    <Label>Numbers</Label>
                    <NumberChips h={h} connection={c} />
                    {i === accounts.length - 1 && (
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        {editNumbers}
                        {h.code && (
                          <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-xs text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                            {h.code}
                          </span>
                        )}
                        <StatusPill tone={h.autoFillTotalLeads ? "ok" : "off"}>
                          Auto-fill {h.autoFillTotalLeads ? "on" : "off"}
                        </StatusPill>
                        <ChatsLink href={`/admin/whatsapp?streamer=${h.accountId}`} label={`WhatsApp chats of @${h.handle}`} />
                      </div>
                    )}
                  </div>
                </AccountBlock>
              ))
            )}
          </div>

          <div className="min-w-0 divide-y divide-zinc-200 dark:divide-zinc-800">
            <div className="p-4">
              {connector ? (
                <ConnectorBlock c={connector} onEdit={() => onOpen({ kind: "dm-edit", c: connector })}>
                  <ChatsLink
                    href={`/admin/whatsapp?ch=tiktok&view=chats&streamer=${h.accountId}`}
                    label={`TikTok DMs of @${h.handle}`}
                  />
                </ConnectorBlock>
              ) : (
                <BlockHead
                  mark={<TikTokMark className="h-7 w-7" />}
                  title="TikTok DM"
                  action={
                    connector === null && (
                      <button
                        type="button"
                        onClick={() => onOpen({ kind: "dm-add", h })}
                        disabled={!connections.some((c) => c.isActive)}
                        aria-label={`Connect TikTok DM for @${h.handle}`}
                        className={btn.secondary}
                      >
                        Connect
                      </button>
                    )
                  }
                >
                  <StatusPill tone={connector === null ? "off" : "bad"}>
                    {connector === null ? "Not connected" : "Couldn't load"}
                  </StatusPill>
                </BlockHead>
              )}
            </div>
            {sheet && (
              <div className="p-4">
                <SheetBlock r={sheet} />
              </div>
            )}
            {drive && (
              <div className="p-4">
                <DriveBlock h={drive} />
              </div>
            )}
          </div>
        </div>
      </div>
    </Panel>
  );
}

function ChatsLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      aria-label={label}
      className="inline-flex min-h-11 items-center text-sm font-medium text-blue-600 lg:min-h-9 dark:text-blue-400"
    >
      Chats ›
    </Link>
  );
}
