"use client";

import { useState } from "react";

/**
 * The setup part of a channel's block (webhook URL, API, checks). Always shown
 * on a laptop; on a phone it folds away once the channel is connected, so a
 * streamer's card stays short.
 */
export function Setup({ open: initial, children }: { open: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(initial);
  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-blue-600 lg:hidden dark:text-blue-400"
      >
        Setup
        <span aria-hidden="true" className={`transition-transform ${open ? "rotate-90" : ""}`}>
          ›
        </span>
      </button>
      <div className={`space-y-4 lg:block ${open ? "mt-1 lg:mt-0" : "hidden"}`}>{children}</div>
    </div>
  );
}
