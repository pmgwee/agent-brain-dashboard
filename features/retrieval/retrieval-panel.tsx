"use client";

import { cn } from "@/lib/utils";
import { useDashboard } from "@/lib/hooks/use-dashboard";
import type {
  ProjectDashboard,
  RerankState,
  RetrievalChannel,
  RetrievalDashboard,
} from "@/lib/snapshot-types";
import { SectionHeader } from "@/components/ui/section-header";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { RetrievalSearch } from "./retrieval-search";

/**
 * One retrieval channel: its weight, and whether it can fire.
 *
 * The weight bar is scaled against the largest weight rather than against 1.0, because these are
 * RRF channel weights and not probabilities — drawing 0.6 as "60% full" would invite reading them
 * as shares of something.
 */
function Channel({ channel, maxWeight }: { channel: RetrievalChannel; maxWeight: number }) {
  const width = maxWeight > 0 ? (channel.weight / maxWeight) * 100 : 0;
  return (
    <div className="space-y-1.5 rounded-lg border border-border/60 bg-surface-2/40 px-3 py-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="flex items-center gap-2 text-sm font-medium text-foreground">
          <span
            role="img"
            aria-label={channel.available ? "available" : "unavailable"}
            className={cn(
              "size-2 shrink-0 rounded-full",
              channel.available ? "bg-success" : "bg-muted-foreground/40",
            )}
          />
          {channel.name}
        </span>
        <span className="shrink-0 tabular-nums text-xs text-muted-foreground">
          {channel.weight.toFixed(1)}
        </span>
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-muted/60">
        <div
          className={cn("h-full rounded-full", channel.available ? "bg-primary" : "bg-muted-foreground/30")}
          style={{ width: `${width}%` }}
        />
      </div>
      <p className="text-[11px] leading-snug text-muted-foreground">{channel.detail}</p>
    </div>
  );
}

/**
 * The cross-encoder stage.
 *
 * Installed and on are shown as two separate facts. Off is the expected state — it costs ~90 ms per
 * candidate, so callers opt in per query — and collapsing the two into one indicator would let a
 * reader conclude their searches were being re-ranked when none of them were.
 */
function Rerank({ rerank }: { rerank: RerankState }) {
  const label = !rerank.installed
    ? "not installed"
    : rerank.on_by_default
      ? "on by default"
      : "installed, opt-in";
  return (
    <div className="space-y-1.5 rounded-lg border border-border/60 bg-surface-2/40 px-3 py-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm font-medium text-foreground">Cross-encoder rerank</span>
        <span
          className={cn(
            "shrink-0 rounded-md border px-2 py-0.5 text-[11px]",
            rerank.installed
              ? "border-border/60 bg-muted/50 text-muted-foreground"
              : "border-border/60 bg-muted/40 text-muted-foreground",
          )}
        >
          {label}
        </span>
      </div>
      <p className="text-[11px] leading-snug text-muted-foreground">{rerank.detail}</p>
      {rerank.installed && (
        <p className="text-[11px] tabular-nums text-muted-foreground">
          top {rerank.depth} candidates · ~{rerank.measured_ms_per_candidate} ms each · ~
          {((rerank.depth * rerank.measured_ms_per_candidate) / 1000).toFixed(1)} s per query
        </p>
      )}
    </div>
  );
}

function Retrieval({
  retrieval,
  projects,
}: {
  retrieval: RetrievalDashboard;
  projects: ProjectDashboard[];
}) {
  const maxWeight = Math.max(...retrieval.channels.map((c) => c.weight), 0);
  const unavailable = retrieval.channels.filter((c) => !c.available);
  return (
    <Card>
      <CardContent className="space-y-4 p-5">
        <div>
          <p className="text-sm text-foreground">{retrieval.fusion}</p>
          <p className="mt-1 text-[11px] tabular-nums text-muted-foreground">
            depth {retrieval.configuration.fusion_depth} per channel · at most{" "}
            {retrieval.configuration.max_hits_per_session} hits per session
          </p>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          {retrieval.channels.map((channel) => (
            <Channel key={channel.name} channel={channel} maxWeight={maxWeight} />
          ))}
        </div>

        <Rerank rerank={retrieval.rerank} />

        <RetrievalSearch projects={projects} />

        {unavailable.length > 0 && (
          <p className="text-[11px] leading-snug text-muted-foreground">
            {unavailable.length === 1 ? "One channel is" : `${unavailable.length} channels are`}{" "}
            unavailable. That is a supported state, not a fault — retrieval falls back rather than
            failing, and fusing a single channel returns it unchanged.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function RetrievalSkeleton() {
  return (
    <Card>
      <CardContent className="space-y-4 p-5">
        <Skeleton className="h-5 w-72" />
        <div className="grid gap-2 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-lg" />
          ))}
        </div>
        <Skeleton className="h-16 rounded-lg" />
      </CardContent>
    </Card>
  );
}

export function RetrievalPanel() {
  const { data, isLoading } = useDashboard();
  const retrieval = data?.retrieval;

  return (
    <div>
      <SectionHeader
        title="Retrieval"
        description="Which channels answer a query, how they are weighted, and which can currently fire"
      />
      <div className="mt-4">
        {isLoading || !retrieval ? (
          <RetrievalSkeleton />
        ) : (
          <Retrieval retrieval={retrieval} projects={data?.projects ?? []} />
        )}
      </div>
    </div>
  );
}
