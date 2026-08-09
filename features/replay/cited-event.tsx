"use client";

import * as React from "react";
import { ChevronRight, Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";
import type { ReplayEvent } from "@/lib/snapshot-types";

/**
 * A citation you can open, wherever a citation appears.
 *
 * Provenance deliberately does **not** get a panel of its own. `event:<uuid>` is written into every
 * orientation, every memory, and every search result, and a reader meets it in those places — so a
 * separate "provenance" view would mean leaving what you were reading to go look something up, then
 * coming back to find your place. The whole value of a citation is that it can be checked without
 * losing the thread.
 *
 * So this is a disclosure, not a link: it fetches the one event on first open and keeps it after.
 * One event, never the session — the session it belongs to may be 16,078 events and 100 MB.
 *
 * A miss is a normal outcome, not an error. A citation can point into another project's ledger, and
 * "not held here" is the honest answer; it never becomes a cross-project read.
 */
export function CitedEvent({
  eventId,
  project,
  label,
  className,
}: {
  eventId: string;
  project: string;
  /** What the control reads as when closed. Defaults to the citation itself. */
  label?: React.ReactNode;
  className?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const [event, setEvent] = React.useState<ReplayEvent | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  async function toggle() {
    const next = !open;
    setOpen(next);
    if (!next || event || loading) return;
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/replay?project=${encodeURIComponent(project)}&event=${encodeURIComponent(eventId)}`,
        { cache: "no-store" },
      );
      const body = await response.json();
      if (!response.ok) {
        setError(body?.detail ?? `could not open the citation (${response.status})`);
      } else {
        setEvent(body as ReplayEvent);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={cn("min-w-0", className)}>
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        className="inline-flex max-w-full items-center gap-1 rounded-md border border-border/60 bg-surface-2/60 px-1.5 py-0.5 text-[10px] text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
      >
        {loading ? (
          <Loader2 className="size-3 shrink-0 animate-spin" aria-hidden="true" />
        ) : (
          <ChevronRight
            className={cn("size-3 shrink-0 transition-transform", open && "rotate-90")}
            aria-hidden="true"
          />
        )}
        <span className="truncate font-mono">{label ?? `event:${eventId.slice(0, 8)}`}</span>
      </button>

      {open && error && (
        <p className="mt-1.5 rounded-md border border-border/60 bg-muted/30 px-2 py-1.5 text-[11px] leading-snug text-muted-foreground">
          {error}
        </p>
      )}

      {open && event && (
        <div className="mt-1.5 space-y-1.5 rounded-md border border-border/60 bg-surface px-2.5 py-2">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-[10px] text-muted-foreground">
            <span className="rounded border border-border/60 px-1 uppercase tracking-wide">
              {event.harness}
            </span>
            <span className="text-foreground">{event.event_type}</span>
            <span className="tabular-nums">{new Date(event.occurred_at).toLocaleString()}</span>
            {event.git_branch && <span className="font-mono">{event.git_branch}</span>}
          </div>
          <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words text-[11px] leading-snug text-foreground">
            {event.content ?? "This event carries no text — it is a state change, not a turn."}
          </pre>
          <p className="truncate font-mono text-[10px] text-muted-foreground" title={event.source_locator}>
            {event.source_locator}
          </p>
        </div>
      )}
    </div>
  );
}
