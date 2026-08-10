"use client";

import * as React from "react";
import { History } from "lucide-react";

import { formatNumber } from "@/lib/brain";
import { useDashboard } from "@/lib/hooks/use-dashboard";
import { Surface } from "@/components/ui/surface";
import { SectionHeader } from "@/components/ui/section-header";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ReplayPage, ReplaySession } from "@/lib/snapshot-types";

import { CitedEvent } from "./cited-event";

/**
 * Walk one captured session, turn by turn.
 *
 * Everything else on this dashboard is an aggregate, and an aggregate cannot answer "what actually
 * happened in that session" — the one question a transcript is uniquely able to answer, and the one
 * the terminal cannot: 16,078 events do not read in a scrollback buffer.
 *
 * **A page at a time, always.** The list is a projection — a preview per turn, with the harness's
 * original record dropped — because the whole session serialises to 100 MB. Opening a turn fetches
 * that single event, through the same control a citation uses anywhere else on the page.
 */

const PAGE = 100;

function typeTone(eventType: string) {
  if (eventType.startsWith("user.")) return "border-primary/40 bg-primary/10 text-primary";
  if (eventType.startsWith("tool.")) return "border-border/60 bg-muted/40 text-muted-foreground";
  if (eventType.startsWith("session.")) return "border-success/40 bg-success/10 text-success";
  return "border-border/60 bg-surface-2/60 text-foreground";
}

export function ReplayPanel() {
  const { data, isLoading } = useDashboard();
  const projects = data?.projects ?? [];

  const [chosen, setChosen] = React.useState<string | null>(null);
  const project = chosen ?? projects[0]?.project_id ?? "";

  const [sessions, setSessions] = React.useState<ReplaySession[] | null>(null);
  const [session, setSession] = React.useState<string | null>(null);
  const [page, setPage] = React.useState<ReplayPage | null>(null);
  const [offset, setOffset] = React.useState(0);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  async function call(params: string) {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/replay?project=${encodeURIComponent(project)}${params}`, {
        cache: "no-store",
      });
      const body = await response.json();
      if (!response.ok) {
        // The route's own wording says why — `not-configured` explains that a deployed dashboard
        // reads a pushed snapshot and cannot read a ledger, which "failed" would not.
        setError(body?.detail ?? `replay failed (${response.status})`);
        return null;
      }
      return body;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function loadSessions() {
    const body = await call("");
    if (body) {
      setSessions(body as ReplaySession[]);
      setSession(null);
      setPage(null);
      setOffset(0);
    }
  }

  async function open(id: string, at: number) {
    const body = await call(
      `&session=${encodeURIComponent(id)}&limit=${PAGE}&offset=${at}`,
    );
    if (body) {
      setSession(id);
      setPage(body as ReplayPage);
      setOffset(at);
    }
  }

  const shown = page ? page.offset + page.turns.length : 0;

  return (
    <Surface variant="elevated" className="p-5">
      <SectionHeader
        title="Session replay"
        description="One captured session, turn by turn — the question an aggregate cannot answer"
      />

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {projects.length > 1 && (
          <>
            <label htmlFor="replay-project" className="sr-only">
              Project
            </label>
            <select
              id="replay-project"
              value={project}
              onChange={(e) => {
                setChosen(e.target.value);
                setSessions(null);
                setSession(null);
                setPage(null);
              }}
              className="rounded-md border border-border/60 bg-surface px-2 py-1.5 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            >
              {projects.map((candidate) => (
                <option key={candidate.project_id} value={candidate.project_id}>
                  {candidate.display_name}
                </option>
              ))}
            </select>
          </>
        )}
        <Button size="sm" onClick={loadSessions} disabled={busy || !project}>
          {busy && !page ? "Loading…" : "Load sessions"}
        </Button>
        {/*
          The project list comes from the snapshot, and `brain dashboard` takes ~18 s on this
          corpus. Without this line the panel is a disabled button for those 18 s with no stated
          reason — which reads as broken, not as loading. Replay itself needs none of that; it needs
          one project id, and this is the only thing it waits on.
        */}
        {!project && (
          <span className="text-[11px] text-muted-foreground">
            Waiting for the snapshot — the project list comes from it.
          </span>
        )}
        {session && (
          <Button size="sm" variant="ghost" onClick={() => { setSession(null); setPage(null); }}>
            Back to sessions
          </Button>
        )}
      </div>

      {error && (
        <p className="mt-3 rounded-md border border-danger/40 bg-danger/10 px-2 py-1.5 text-[11px] leading-snug text-danger">
          {error}
        </p>
      )}

      {isLoading && !sessions && <Skeleton className="mt-4 h-24 w-full rounded-xl" />}

      {!session && sessions && sessions.length === 0 && (
        <p className="mt-3 text-[11px] text-muted-foreground">
          No sessions captured for this project yet.
        </p>
      )}

      {!session && sessions && sessions.length > 0 && (
        <ul className="mt-3 space-y-1">
          {sessions.map((s) => (
            <li key={s.native_session_id}>
              <button
                type="button"
                onClick={() => open(s.native_session_id, 0)}
                className="flex w-full items-baseline justify-between gap-3 rounded-lg border border-border/60 bg-surface-2/40 px-3 py-2 text-left transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
              >
                <span className="truncate font-mono text-[11px] text-foreground">
                  {s.native_session_id}
                </span>
                <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                  {formatNumber(s.event_count)} events · {new Date(s.last_event_at).toLocaleDateString()}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {session && page && (
        <>
          <p className="mt-3 text-[11px] tabular-nums text-muted-foreground">
            {formatNumber(page.offset + 1)}–{formatNumber(shown)} of{" "}
            {formatNumber(page.total_events)} events
          </p>
          <ol className="mt-2 space-y-1">
            {page.turns.map((turn) => (
              <li
                key={turn.event_id}
                className="rounded-lg border border-border/60 bg-surface-2/40 px-3 py-2"
              >
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="shrink-0 tabular-nums text-[10px] text-muted-foreground">
                    {new Date(turn.occurred_at).toLocaleTimeString()}
                  </span>
                  <span
                    className={cn(
                      "shrink-0 rounded border px-1 text-[10px] uppercase tracking-wide",
                      typeTone(turn.event_type),
                    )}
                  >
                    {turn.event_type}
                  </span>
                </div>
                {turn.preview ? (
                  <p className="mt-1 whitespace-pre-wrap break-words text-[11px] leading-snug text-foreground">
                    {turn.preview}
                    {turn.truncated && (
                      <span className="text-muted-foreground">
                        {" "}
                        … {formatNumber(turn.characters)} characters
                      </span>
                    )}
                  </p>
                ) : (
                  <p className="mt-1 text-[11px] italic text-muted-foreground">
                    No text — a state change, not a turn.
                  </p>
                )}
                <CitedEvent
                  className="mt-1.5"
                  eventId={turn.event_id}
                  project={project}
                  label={turn.truncated ? "open in full" : `event:${turn.event_id.slice(0, 8)}`}
                />
              </li>
            ))}
          </ol>
          <div className="mt-3 flex items-center gap-2">
            <Button
              size="sm"
              variant="ghost"
              disabled={busy || offset === 0}
              onClick={() => open(session, Math.max(0, offset - PAGE))}
            >
              Previous
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={busy || shown >= page.total_events}
              onClick={() => open(session, offset + PAGE)}
            >
              Next
            </Button>
          </div>
        </>
      )}

      <div className="mt-4 flex items-start gap-2 rounded-xl border border-border/60 bg-surface-2/50 p-3 text-[11px] leading-snug text-muted-foreground">
        <History className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
        A page at a time, always. The largest session here runs past 16,000 events and serialises to 100 MB whole, so the
        list carries a preview per turn and opening one fetches that single event.
      </div>
    </Surface>
  );
}
