"use client";

import { useState } from "react";
import { Label, btn } from "./ui";

/**
 * A webhook URL with its Copy button. Clipboard is refused in several in-app
 * webviews, so on failure the text is selected for a manual copy.
 */
export function CopyUrl({ url }: { url: string }) {
  // The element to select on failure, held in state (a callback ref sets it).
  const [el, setEl] = useState<HTMLElement | null>(null);
  const [state, setState] = useState<"yes" | "failed" | null>(null);

  async function copy() {
    try {
      if (!navigator.clipboard) throw new Error("clipboard unavailable");
      await navigator.clipboard.writeText(url);
      setState("yes");
      setTimeout(() => setState(null), 2000);
    } catch {
      setState("failed");
      if (el) {
        const range = document.createRange();
        range.selectNodeContents(el);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(range);
      }
    }
  }

  return (
    <div>
      <Label>Webhook URL</Label>
      <div className="flex gap-2">
        <div
          ref={setEl}
          title={url}
          className="flex h-11 min-w-0 flex-1 items-center overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50 px-3 font-mono text-xs text-zinc-700 select-all dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300 lg:h-9"
        >
          <span className="truncate">{url}</span>
        </div>
        <button type="button" onClick={copy} className={btn.primary}>
          {state === "yes" ? "Copied ✓" : state === "failed" ? "Select" : "Copy"}
        </button>
      </div>
    </div>
  );
}
