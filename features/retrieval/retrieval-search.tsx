"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import type { ExplainHit, ExplainResult, ProjectDashboard } from "@/lib/snapshot-types";
import { Button } from "@/components/ui/button";
import { CitedEvent } from "@/features/replay/cited-event";

/**
 * Run a query through the brain's own retrieval, and show why each hit ranked where it did.
 *
 * The panel above this states which channels exist and could never state what they *did*. That is
 * the difference between a settings page and an instrument, and it was the honest criticism of the
 * whole section: every number a results view needs already existed inside `brain explain`, and only
 * the renderer was missing.
 *
 * The per-channel ranks are the point, not decoration. A hit with no keyword rank at all was found
 * **only** by meaning or by shared evidence — which is precisely what the vector and graph channels
 * were built for, and precisely what a keyword-only search would have missed. Showing the fused
 * position without showing that would hide the one thing worth knowing.
 */

/** A rank cell that distinguishes "ranked 4th" from "this channel never saw it". */
function Rank({ label, value }: { label: string; value: number | null }) {
  return (
    <span
      className={cn(
        "inline-flex items-baseline gap-1 rounded-md border px-1.5 py-0.5 text-[10px] tabular-nums",
        value === null
          ? "border-border/50 bg-muted/30 text-muted-foreground/70"
          : "border-border/60 bg-surface-2/60 text-foreground",
      )}
      title={
        value === null
          ? `the ${label} channel did not return this hit`
          : `ranked ${value} by the ${label} channel`
      }
    >
      <span className="uppercase tracking-wide text-muted-foreground">{label}</span>
      {value === null ? "—" : value}
    </span>
  );
}

function Hit({ hit, project }: { hit: ExplainHit; project: string }) {
  const keywordBlind = hit.events_rank === null && hit.memories_rank === null;
  return (
    <li className="space-y-1.5 rounded-lg border border-border/60 bg-surface-2/40 px-3 py-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="flex min-w-0 items-baseline gap-2">
          <span className="shrink-0 tabular-nums text-xs font-medium text-muted-foreground">
            {hit.fused_rank}
          </span>
          <span className="truncate text-sm text-foreground" title={hit.title}>
            {hit.title || "(untitled)"}
          </span>
        </span>
        <span
          className={cn(
            "shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] uppercase tracking-wide",
            hit.source === "memory"
              ? "border-primary/40 bg-primary/10 text-primary"
              : "border-border/60 bg-muted/40 text-muted-foreground",
          )}
        >
          {hit.source}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <Rank label="events" value={hit.events_rank} />
        <Rank label="memories" value={hit.memories_rank} />
        <span className="text-[10px] tabular-nums text-muted-foreground">
          fused {hit.rank_score.toFixed(4)}
        </span>
      </div>
      <p
        className={cn(
          "text-[11px] leading-snug",
          keywordBlind ? "text-primary" : "text-muted-foreground",
        )}
      >
        {hit.verdict}
      </p>
      {/*
        Only event hits open. A memory's id is a memory id, and asking the replay route for it
        would be a lookup that is *correctly* a miss — a 404 rendered as "not held here" reads as a
        bug rather than as the type mismatch it is. A memory's own provenance is its evidence list,
        which is a different control on a different surface.
      */}
      {hit.source === "event" && (
        <CitedEvent eventId={hit.id} project={project} />
      )}
    </li>
  );
}

export function RetrievalSearch({ projects }: { projects: ProjectDashboard[] }) {
  const [query, setQuery] = React.useState("");
  const [chosen, setChosen] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<ExplainResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);

  // Derived, not synced. The snapshot arrives after first render, so a `useEffect` that copied the
  // first project into state would be setting state from a prop — which reads as a race and lints
  // as one. Falling back at read time is the same behaviour without the extra render.
  const project = chosen ?? projects[0]?.project_id ?? "";

  async function run(event: React.FormEvent) {
    event.preventDefault();
    if (!query.trim() || running) return;
    setRunning(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/search?q=${encodeURIComponent(query.trim())}&project=${encodeURIComponent(project)}`,
        { cache: "no-store" },
      );
      const body = await response.json();
      if (!response.ok) {
        // The route's own wording is better than anything generic invented here — `not-configured`
        // in particular explains that the deployed dashboard reads a snapshot and cannot query a
        // ledger, which "search failed" would not.
        setError(body?.detail ?? `search failed (${response.status})`);
        setResult(null);
      } else {
        setResult(body as ExplainResult);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
      setResult(null);
    } finally {
      setRunning(false);
    }
  }

  const keywordBlindCount =
    result?.hits.filter((hit) => hit.events_rank === null && hit.memories_rank === null).length ?? 0;

  return (
    <div className="space-y-3 rounded-lg border border-border/60 bg-surface-2/40 px-3 py-3">
      <form onSubmit={run} className="flex flex-wrap items-center gap-2">
        <label htmlFor="retrieval-query" className="sr-only">
          Search the brain
        </label>
        <input
          id="retrieval-query"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Ask what the brain knows…"
          className="min-w-0 flex-1 rounded-md border border-border/60 bg-surface px-2.5 py-1.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
        />
        {projects.length > 1 && (
          <>
            <label htmlFor="retrieval-project" className="sr-only">
              Project
            </label>
            <select
              id="retrieval-project"
              value={project}
              onChange={(event) => setChosen(event.target.value)}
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
        <Button type="submit" disabled={running || !query.trim()} size="sm">
          {running ? "Searching…" : "Search"}
        </Button>
      </form>

      {error && (
        <p className="rounded-md border border-danger/40 bg-danger/10 px-2 py-1.5 text-[11px] leading-snug text-danger">
          {error}
        </p>
      )}

      {result && result.hits.length === 0 && (
        <p className="text-[11px] leading-snug text-muted-foreground">
          Nothing matched. With three channels fused, an empty result means no keyword overlap
          <em> and </em> no near-enough meaning — which usually means the subject genuinely is not in
          this corpus.
        </p>
      )}

      {result && result.hits.length > 0 && (
        <>
          <ul className="space-y-1.5">
            {result.hits.map((hit) => (
              <Hit key={hit.id} hit={hit} project={project} />
            ))}
          </ul>
          <p className="text-[11px] leading-snug text-muted-foreground">
            {keywordBlindCount > 0 ? (
              <>
                <strong className="text-primary">{keywordBlindCount}</strong> of {result.hits.length}{" "}
                were found with no keyword rank at all — by meaning or by shared evidence. A
                keyword-only search would have missed them.
              </>
            ) : (
              <>Every hit was also found by a keyword channel.</>
            )}
            {!result.vector_available && " The vector channel is unavailable, so this was keyword and graph only."}
          </p>
        </>
      )}
    </div>
  );
}
