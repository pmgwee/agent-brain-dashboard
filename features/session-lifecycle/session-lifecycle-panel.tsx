"use client";

import * as React from "react";

import { SectionHeader } from "@/components/ui/section-header";
import { Skeleton } from "@/components/ui/skeleton";
import { Surface } from "@/components/ui/surface";
import { useDashboard } from "@/lib/hooks/use-dashboard";
import type { ProjectDashboard, SessionStatus } from "@/lib/snapshot-types";
import { cn } from "@/lib/utils";

import { SessionRow } from "./session-row";

type Tab = "active" | "stale" | "closed";

const TABS: Array<{ id: Tab; label: string }> = [
  { id: "active", label: "Active" },
  { id: "stale", label: "Stale open" },
  { id: "closed", label: "Closed" },
];

function sessionsFor(project: ProjectDashboard, tab: Tab): SessionStatus[] {
  const sessions = project.sessions;
  if (!sessions) return [];
  if (tab === "active") return sessions.active;
  if (tab === "stale") return sessions.stale_open;
  return [...sessions.recent_closed, ...sessions.historical_uninstrumented];
}

export function SessionLifecyclePanelView({
  projects,
  loading = false,
}: {
  projects: ProjectDashboard[];
  loading?: boolean;
}) {
  const [tab, setTab] = React.useState<Tab>("active");
  const rows = projects.flatMap((project) =>
    sessionsFor(project, tab).map((session) => ({ project, session })),
  );
  const counts = {
    active: projects.reduce((sum, project) => sum + (project.sessions?.active.length ?? 0), 0),
    stale: projects.reduce((sum, project) => sum + (project.sessions?.stale_open.length ?? 0), 0),
    closed: projects.reduce(
      (sum, project) =>
        sum +
        (project.sessions?.recent_closed.length ?? 0) +
        (project.sessions?.historical_uninstrumented.length ?? 0),
      0,
    ),
  };
  const truncated = projects.some((project) => project.sessions?.truncated);
  const unattributed = projects.reduce(
    (totals, project) => {
      const summary = project.sessions?.unattributed_mcp;
      if (!summary) return totals;
      totals.requests += summary.requests;
      totals.succeeded += summary.succeeded;
      totals.failed += summary.failed;
      totals.truncated ||= summary.truncated;
      return totals;
    },
    { requests: 0, succeeded: 0, failed: 0, truncated: false },
  );

  return (
    <Surface variant="elevated" className="p-5">
      <SectionHeader
        title="Session lifecycle"
        description="Near-real-time hook, pull, boundary, and capture receipts — delivery counts alone do not prove a hook fired"
        actions={
          <span className="rounded-full border border-info/30 bg-info/10 px-2.5 py-1 text-[11px] text-info">
            ≤10 s poll target; snapshot generation may be slower
          </span>
        }
      />

      <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Session state">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={cn(
              "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring/60",
              tab === item.id
                ? "border-primary/40 bg-primary/10 text-primary"
                : "border-border bg-surface/50 text-muted-foreground hover-capable:hover:text-foreground",
            )}
          >
            {item.label} · {counts[item.id]}
          </button>
        ))}
      </div>

      {unattributed.requests > 0 ? (
        <div className="mt-4 rounded-2xl border border-info/30 bg-info/10 p-4 text-sm text-foreground">
          <p className="font-medium">
            {unattributed.succeeded} successful on-demand pulls
            {unattributed.failed > 0 ? `; ${unattributed.failed} failed` : ""}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            MCP transport did not provide a native session ID, so these verified calls cannot be assigned to a specific session without guessing.
            {unattributed.truncated ? " This seven-day count is bounded." : " Seven-day window."}
          </p>
        </div>
      ) : null}

      {loading ? (
        <Skeleton className="mt-4 h-48 w-full rounded-2xl" />
      ) : rows.length ? (
        <div className="mt-4 space-y-3" role="tabpanel">
          {rows.map(({ project, session }) => (
            <div key={`${project.project_id}-${session.harness}-${session.native_session_id}`}>
              <p className="mb-1.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                {project.display_name}
              </p>
              <SessionRow session={session} />
            </div>
          ))}
        </div>
      ) : (
        <div className="mt-4 rounded-2xl border border-dashed border-border p-5 text-sm text-muted-foreground">
          {projects.some((project) => project.sessions)
            ? `No ${tab.replaceAll("_", " ")} sessions in the bounded snapshot.`
            : "Session telemetry is unavailable in this cached schema-v2 snapshot."}
        </div>
      )}

      {truncated ? (
        <p className="mt-3 text-[11px] text-warning">
          This snapshot is bounded. Use the paginated `brain sessions status` CLI for the complete list.
        </p>
      ) : null}
    </Surface>
  );
}

export function SessionLifecyclePanel() {
  const { data, isLoading } = useDashboard();
  return <SessionLifecyclePanelView projects={data?.projects ?? []} loading={isLoading} />;
}
