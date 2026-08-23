"use client";

import { AlertTriangle, FolderGit2, RotateCw } from "lucide-react";

import { cn } from "@/lib/utils";
import { formatBytes, formatNumber, formatRelativeTime, parseBrainTime } from "@/lib/brain";
import { useDashboard } from "@/lib/hooks/use-dashboard";
import type {
  ConsolidationQueue,
  EmbeddingCoverage,
  LifecycleSummary,
  ProjectDashboard,
  ProviderState,
} from "@/lib/snapshot-types";
import { SectionHeader } from "@/components/ui/section-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CountUp } from "@/components/ui/count-up";
import { Stagger, StaggerItem } from "@/components/ui/stagger";
import { EmptyState } from "@/components/ui/empty-state";

function HealthDot({ healthy }: { healthy: boolean }) {
  return (
    <span
      role="img"
      className={cn("size-2 shrink-0 rounded-full", healthy ? "bg-success" : "bg-danger")}
      aria-label={healthy ? "healthy" : "unhealthy"}
    />
  );
}

function HarnessDot({
  label,
  count,
  color,
}: {
  label: string;
  count: number;
  color: string;
}) {
  return (
    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
      <span className="size-2 rounded-full" style={{ background: color }} aria-hidden="true" />
      <span className="tabular-nums text-foreground">{formatNumber(count)}</span>
      <span className="hidden sm:inline">{label}</span>
    </span>
  );
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border/60 bg-surface-2/40 px-2.5 py-2">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-sm font-medium tabular-nums text-foreground">{value}</p>
    </div>
  );
}


/**
 * What the memories are doing, not how many there are.
 *
 * A memory count says the brain is growing. It cannot say whether anything is being used, which is
 * the difference between remembering and merely storing — and the reason a brain can look healthy
 * while quietly becoming a write-only archive.
 *
 * Nothing here is a defect. Every figure is an observation whose meaning is in the trend, so the
 * panel states them and stops.
 */
function Lifecycle({ l, total }: { l: LifecycleSummary; total: number }) {
  if (total === 0) return null;
  const used = total - l.never_retrieved;
  const pct = (n: number) => (total > 0 ? Math.round((n / total) * 100) : 0);
  return (
    <div className="space-y-1.5">
      <p className="text-[11px] text-muted-foreground">Memory lifecycle</p>
      <div className="grid grid-cols-2 gap-1.5 text-[11px] sm:grid-cols-4">
        <LifecycleStat label="retrieved" value={used} percent={pct(used)} tone="good" />
        <LifecycleStat label="stale" value={l.stale} percent={pct(l.stale)} tone="warn" />
        <LifecycleStat label="unlinked" value={l.unlinked} percent={pct(l.unlinked)} tone="warn" />
        <LifecycleStat label="withdrawn" value={l.withdrawn} percent={pct(l.withdrawn)} tone="mute" />
      </div>
    </div>
  );
}

function LifecycleStat({
  label,
  value,
  percent,
  tone,
}: {
  label: string;
  value: number;
  percent: number;
  tone: "good" | "warn" | "mute";
}) {
  return (
    <div className="rounded-md border border-border/60 bg-surface-2/40 px-2 py-1.5">
      <p
        className={cn(
          "tabular-nums font-medium",
          tone === "good" && "text-success",
          tone === "warn" && value > 0 && "text-warning",
          (tone === "mute" || value === 0) && "text-muted-foreground",
        )}
      >
        {value.toLocaleString()}
        <span className="ml-1 text-[10px] font-normal text-muted-foreground">{percent}%</span>
      </p>
      <p className="text-[10px] text-muted-foreground">{label}</p>
    </div>
  );
}

/**
 * Consolidation queue state.
 *
 * A backlog here is invisible from anywhere else: memories simply arrive more slowly, which looks
 * exactly like a project where less happened. The live brain sat at 2,084 pending against 2,285
 * completed with three dead letters, and nothing said so.
 *
 * The dead-letter reason is shown rather than only counted, because a count says something is
 * stuck and only the reason says whether it is stuck on you or on the provider — the difference
 * between waiting out a rate limit and fixing a bug.
 */
function ConsolidationState({ c }: { c: ConsolidationQueue }) {
  const outstanding = c.pending + c.leased;
  const done = c.completed;
  const total = outstanding + done;
  const percent = total > 0 ? Math.round((done / total) * 100) : 100;
  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between gap-2 text-[11px]">
        <span className="text-muted-foreground">
          {outstanding === 0 ? "Consolidation caught up" : "Consolidation backlog"}
        </span>
        <span className="tabular-nums text-muted-foreground">
          {outstanding > 0
            ? `${outstanding.toLocaleString()} queued`
            : `${done.toLocaleString()} jobs`}
        </span>
      </div>
      <div
        className="h-1 overflow-hidden rounded-full bg-muted/60"
        role="progressbar"
        aria-label="Consolidation progress"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={cn("h-full rounded-full", outstanding === 0 ? "bg-success" : "bg-warning")}
          style={{ width: `${percent}%` }}
        />
      </div>
      {c.dead_letter > 0 && (
        <p className="pt-0.5 text-[11px] text-danger" title={c.last_dead_letter ?? undefined}>
          {c.dead_letter} dead-lettered
          {c.last_dead_letter ? ` — ${firstClause(c.last_dead_letter)}` : ""}
        </p>
      )}
    </div>
  );
}

/** The useful head of a stored error: the reason, without the payload it quotes. */
function firstClause(error: string): string {
  const cut = error.indexOf("; content was:");
  const head = cut > 0 ? error.slice(0, cut) : error;
  return head.length > 90 ? `${head.slice(0, 90)}…` : head;
}

/**
 * Vector index progress.
 *
 * Search quality depends on how much of the corpus has been embedded, and a partly-built index
 * behaves exactly like a finished one that happens to miss things — so the state gets a row of
 * its own rather than being inferred from a silence.
 */
function EmbeddingProgress({ e }: { e: EmbeddingCoverage }) {
  if (!e.model_installed) {
    return (
      <p className="text-[11px] text-muted-foreground">
        No embedding model — retrieval is keyword-only
      </p>
    );
  }
  const done = e.memories_embedded + e.events_embedded;
  const total = done + e.memories_remaining + e.events_remaining;
  const percent = total > 0 ? Math.round((done / total) * 100) : 100;
  const complete = total === 0 || done === total;
  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between text-[11px]">
        <span className="text-muted-foreground">
          {complete ? "Vector index complete" : "Building vector index"}
        </span>
        <span className="tabular-nums text-muted-foreground">
          {done.toLocaleString()} / {total.toLocaleString()}
        </span>
      </div>
      <div
        className="h-1 overflow-hidden rounded-full bg-muted/60"
        role="progressbar"
        aria-label="Vector index coverage"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={cn("h-full rounded-full", complete ? "bg-success" : "bg-primary")}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

function providerLabel(provider: string): string {
  if (provider === "codegraph") return "CodeGraph";
  if (provider === "llmwiki") return "LLM Wiki";
  return provider;
}

function ProviderBadge({ p }: { p: ProviderState }) {
  const on = p.enabled && p.usable;
  return (
    <span
      title={p.detail}
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px]",
        on
          ? "border-success/30 bg-success/10 text-success"
          : "border-border/60 bg-muted/50 text-muted-foreground",
      )}
    >
      <span className={cn("size-1.5 rounded-full", on ? "bg-success" : "bg-muted-foreground/50")} />
      {providerLabel(p.provider)}
    </span>
  );
}

function ProjectCard({ p }: { p: ProjectDashboard }) {
  const latest = parseBrainTime(p.latest_event_at);
  return (
    <Card>
      <CardContent className="space-y-4 p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <HealthDot healthy={p.healthy} />
            <h3 className="truncate text-sm font-semibold tracking-tight text-foreground">
              {p.display_name}
            </h3>
          </div>
          <span className="shrink-0 text-xs text-muted-foreground">
            {formatRelativeTime(latest)}
          </span>
        </div>

        <div>
          <p className="text-2xl font-semibold tabular-nums text-foreground">
            <CountUp value={p.persisted_events} />
          </p>
          <p className="text-xs text-muted-foreground">persisted events</p>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
          <HarnessDot label="Claude Code" count={p.events_by_harness.claude_code} color="var(--color-harness-claude-code)" />
          <HarnessDot label="Codex" count={p.events_by_harness.codex} color="var(--color-harness-codex)" />
          <HarnessDot label="Hermes" count={p.events_by_harness.hermes} color="var(--color-harness-hermes)" />
        </div>

        <div className="grid grid-cols-3 gap-2">
          <Stat label="Backlog" value={p.backlog_bytes ? formatBytes(p.backlog_bytes) : "0 B"} />
          <Stat label="Quarantined" value={<CountUp value={p.quarantined_records} />} />
          <Stat label="Gaps" value={<CountUp value={p.unresolved_capture_gaps} />} />
        </div>

        <Lifecycle l={p.lifecycle} total={p.memory_records} />

        <ConsolidationState c={p.consolidation} />

        <EmbeddingProgress e={p.embeddings} />

        <div className="flex flex-wrap gap-1.5">
          {p.providers.map((pr) => (
            <ProviderBadge key={pr.provider} p={pr} />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function ProjectCardSkeleton() {
  return (
    <Card>
      <CardContent className="space-y-4 p-5">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-8 w-24" />
        <Skeleton className="h-4 w-full" />
        <div className="grid grid-cols-3 gap-2">
          <Skeleton className="h-12 rounded-lg" />
          <Skeleton className="h-12 rounded-lg" />
          <Skeleton className="h-12 rounded-lg" />
        </div>
      </CardContent>
    </Card>
  );
}

export function ProjectsPanel() {
  const { data, isLoading, isError, refetch } = useDashboard();
  const projects = data?.projects ?? [];

  return (
    <div>
      <SectionHeader
        title="Projects"
        description="Registered projects, event throughput, and provider state"
      />

      {/*
        A failed snapshot fetch is not "no projects". The panel used to collapse both into the
        same empty state, so a transient 502 rendered "No projects registered" beside a brain that
        had three — which reads as broken and sends you looking in the wrong place. Distinguish:
        an unreachable brain gets an error + retry; only a brain with zero registered projects
        gets the registration prompt.
      */}
      {isError && !data ? (
        <div className="mt-4 rounded-2xl border border-border/60 bg-surface/40">
          <EmptyState
            icon={AlertTriangle}
            title="Couldn't load projects"
            description="The brain snapshot didn't arrive — it's usually briefly unreachable and retries on its own."
            action={
              <Button
                variant="secondary"
                size="sm"
                className="gap-1.5"
                onClick={() => refetch()}
              >
                <RotateCw className="size-3.5" aria-hidden="true" />
                Retry
              </Button>
            }
          />
        </div>
      ) : projects.length === 0 && !isLoading ? (
        <div className="mt-4 rounded-2xl border border-border/60 bg-surface/40">
          <EmptyState
            icon={FolderGit2}
            title="No projects registered"
            description="Register a project with the brain CLI to see it here."
          />
        </div>
      ) : (
        <Stagger className="mt-4 grid gap-3 sm:grid-cols-2">
          {isLoading
            ? Array.from({ length: 2 }).map((_, i) => (
                <StaggerItem key={i}>
                  <ProjectCardSkeleton />
                </StaggerItem>
              ))
            : projects.map((p) => (
                <StaggerItem key={p.project_id}>
                  <ProjectCard p={p} />
                </StaggerItem>
              ))}
        </Stagger>
      )}
    </div>
  );
}
