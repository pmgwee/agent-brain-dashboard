"use client";

import { Activity } from "lucide-react";

import { SectionHeader } from "@/components/ui/section-header";
import { Skeleton } from "@/components/ui/skeleton";
import { Surface } from "@/components/ui/surface";
import { formatNumber, formatPct } from "@/lib/brain";
import { useDashboard } from "@/lib/hooks/use-dashboard";
import type { ProjectDashboard } from "@/lib/snapshot-types";

export function ProductionTokenTrendView({
  projects,
  loading = false,
}: {
  projects: ProjectDashboard[];
  loading?: boolean;
}) {
  return (
    <Surface variant="elevated" className="p-5">
      <SectionHeader
        title="Production token trend"
        description="Actual native usage under whichever configuration was active — operational telemetry, not an A/B result"
      />
      <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-warning/30 bg-warning/10 px-2.5 py-1 text-xs font-medium text-warning">
        <Activity className="size-3.5" aria-hidden="true" />
        Observational
      </div>

      {loading ? (
        <Skeleton className="mt-4 h-52 w-full rounded-2xl" />
      ) : (
        <div className="mt-4 space-y-4">
          {projects.map((project) => (
            <article key={project.project_id} className="rounded-2xl border border-border/60 bg-surface-2/30 p-4">
              <h3 className="text-sm font-medium text-foreground">{project.display_name}</h3>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                {project.production_tokens?.statement ?? "Observational production usage is unavailable in this snapshot; no causal savings claim is implied."}
              </p>
              {project.production_tokens?.windows.length ? (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[720px] text-xs">
                    <thead>
                      <tr className="text-left text-muted-foreground">
                        <th className="pb-2 font-normal">Window</th>
                        <th className="pb-2 font-normal">Harness</th>
                        <th className="pb-2 text-right font-normal">Native tokens</th>
                        <th className="pb-2 text-right font-normal">Sessions</th>
                        <th className="pb-2 text-right font-normal">Median/session</th>
                        <th className="pb-2 text-right font-normal">Cached</th>
                        <th className="pb-2 text-right font-normal">Output</th>
                        <th className="pb-2 text-right font-normal">Brain context</th>
                      </tr>
                    </thead>
                    <tbody>
                      {project.production_tokens.windows.flatMap((window) =>
                        window.harnesses.map((row) => (
                          <tr key={`${window.days}-${row.harness}`} className="border-t border-border/50">
                            <td className="py-2 text-muted-foreground">{window.days} day{window.days === 1 ? "" : "s"}</td>
                            <td className="py-2 text-foreground">{row.harness === "claude_code" ? "Claude Code" : "Codex"}</td>
                            <td className="py-2 text-right font-medium tabular-nums text-foreground">{formatNumber(row.total_tokens)}</td>
                            <td className="py-2 text-right tabular-nums text-muted-foreground">{formatNumber(row.sessions)}</td>
                            <td className="py-2 text-right tabular-nums text-muted-foreground">{formatNumber(row.median_tokens_per_session)}</td>
                            <td className="py-2 text-right tabular-nums text-muted-foreground">{formatPct(row.cached_share)}</td>
                            <td className="py-2 text-right tabular-nums text-muted-foreground">{formatPct(row.output_share)}</td>
                            <td className="py-2 text-right tabular-nums text-muted-foreground">{formatNumber(row.brain_context_delivered)}</td>
                          </tr>
                        )),
                      )}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="mt-3 text-xs text-muted-foreground">No native production usage is available in this snapshot.</p>
              )}
            </article>
          ))}
        </div>
      )}
    </Surface>
  );
}

export function ProductionTokenTrendPanel() {
  const { data, isLoading } = useDashboard();
  return <ProductionTokenTrendView projects={data?.projects ?? []} loading={isLoading} />;
}
