"use client";

import { AlertTriangle, CheckCircle2, CircleDashed, ShieldX } from "lucide-react";

import { SectionHeader } from "@/components/ui/section-header";
import { Skeleton } from "@/components/ui/skeleton";
import { Surface } from "@/components/ui/surface";
import { formatNumber, formatPct } from "@/lib/brain";
import { useDashboard } from "@/lib/hooks/use-dashboard";
import type {
  BenchmarkStatus,
  GoalStatus,
  HarnessBenchmarkReport,
  PassRateEstimate,
  ProjectDashboard,
  RatioOfSumsEstimate,
  ThreeGoalBenchmarkReport,
  ThreeGoalContrastReport,
  TokenBenchmarkSummary,
} from "@/lib/snapshot-types";
import { cn } from "@/lib/utils";

const STATUS = {
  proven: {
    label: "Proven",
    icon: CheckCircle2,
    className: "border-success/30 bg-success/10 text-success",
  },
  inconclusive: {
    label: "Inconclusive",
    icon: CircleDashed,
    className: "border-warning/30 bg-warning/10 text-warning",
  },
  quality_blocked: {
    label: "Quality blocked",
    icon: AlertTriangle,
    className: "border-danger/30 bg-danger/10 text-danger",
  },
  invalid: {
    label: "Invalid",
    icon: ShieldX,
    className: "border-danger/30 bg-danger/10 text-danger",
  },
} satisfies Record<BenchmarkStatus, { label: string; icon: typeof CheckCircle2; className: string }>;

function StatusBadge({ status }: { status: BenchmarkStatus }) {
  const state = STATUS[status];
  const Icon = state.icon;
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium", state.className)}>
      <Icon className="size-3.5" aria-hidden="true" />
      {state.label}
    </span>
  );
}

const GOAL_STATUS: Record<GoalStatus, { label: string; className: string }> = {
  proven: { label: "Proven", className: "border-success/30 bg-success/10 text-success" },
  inconclusive: { label: "Inconclusive", className: "border-warning/30 bg-warning/10 text-warning" },
  regressed: { label: "Regressed", className: "border-danger/30 bg-danger/10 text-danger" },
  invalid: { label: "Invalid", className: "border-danger/30 bg-danger/10 text-danger" },
  not_run: { label: "Not measured", className: "border-border bg-muted/30 text-muted-foreground" },
};

function percent(value: number) {
  return `${value.toFixed(1)}%`;
}

function percentagePoints(value: number) {
  return `${value >= 0 ? "+" : ""}${value.toFixed(1)} pp`;
}

type GoalKey = "tokens" | "speed" | "quality";

function goalDisplay(contrast: ThreeGoalContrastReport | undefined, goal: GoalKey) {
  if (!contrast) {
    return { status: "not_run" as GoalStatus, value: "Not measured", ci: "Not measured", samples: 0 };
  }
  const result = contrast[goal];
  if (!result.estimate) {
    return { status: result.status, value: "Not measured", ci: "Not measured", samples: 0 };
  }
  if (goal === "quality") {
    const estimate = result.estimate as PassRateEstimate;
    return {
      status: result.status,
      value: percentagePoints(estimate.difference_percentage_points),
      ci: `${percentagePoints(estimate.confidence_low * 100)} to ${percentagePoints(estimate.confidence_high * 100)}`,
      samples: estimate.samples,
    };
  }
  const estimate = result.estimate as RatioOfSumsEstimate;
  return {
    status: result.status,
    value: percent(estimate.reduction_percent),
    ci: `${percent(estimate.confidence_low_percent)} to ${percent(estimate.confidence_high_percent)}`,
    samples: estimate.samples,
  };
}

const GOALS: Array<{ key: GoalKey; title: string; description: string; gate: string }> = [
  {
    key: "tokens",
    title: "Net native tokens",
    description: "Exact provider totals, including Brain-injected context once",
    gate: "≥10% reduction; adjusted lower bound >0",
  },
  {
    key: "speed",
    title: "End-to-end coding time",
    description: "Whole native process: retrieval, tools, tests, and retries",
    gate: "≥10% reduction; adjusted lower bound >0",
  },
  {
    key: "quality",
    title: "Final-answer quality",
    description: "Pinned tests and evidence-cited historical facts",
    gate: "+5 pp historical superiority; −2 pp overall safety",
  },
];

function contrastValue(contrast: ThreeGoalContrastReport, goal: GoalKey) {
  return goalDisplay(contrast, goal).value;
}

function ThreeGoalResults({
  project,
  report,
}: {
  project: ProjectDashboard;
  report: ThreeGoalBenchmarkReport | null | undefined;
}) {
  const headline = report?.contrasts.find((contrast) => contrast.contrast_id === "c4_vs_c0");
  const incremental = ["c1_vs_c0", "c2_vs_c1", "c3_vs_c2", "c4_vs_c3"]
    .map((id) => report?.contrasts.find((contrast) => contrast.contrast_id === id))
    .filter((contrast): contrast is ThreeGoalContrastReport => Boolean(contrast));

  return (
    <section className="rounded-2xl border border-border/60 bg-surface-2/30 p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-medium text-foreground">{project.display_name} · C4 versus C0</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Three independent release gates. No combined success badge.
          </p>
        </div>
        <span className="rounded-full border border-border bg-muted/30 px-2.5 py-1 text-[11px] text-muted-foreground">
          {report ? `${report.bootstrap_resamples.toLocaleString()} task-clustered resamples` : "No completed run"}
        </span>
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-3">
        {GOALS.map((goal) => {
          const display = goalDisplay(headline, goal.key);
          const state = GOAL_STATUS[display.status];
          return (
            <article key={goal.key} className="rounded-xl border border-border/60 bg-surface/60 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h4 className="text-sm font-medium text-foreground">{goal.title}</h4>
                  <p className="mt-1 text-[11px] leading-4 text-muted-foreground">{goal.description}</p>
                </div>
                <span className={cn("shrink-0 rounded-full border px-2 py-1 text-[10px] font-medium", state.className)}>
                  {state.label}
                </span>
              </div>
              <p className={cn("mt-4 text-2xl font-semibold tabular-nums", display.status === "regressed" ? "text-danger" : "text-foreground")}>
                {display.value}
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">95% adjusted CI {display.ci}</p>
              <p className="mt-3 border-t border-border/60 pt-3 text-[10px] leading-4 text-muted-foreground">
                Gate: {goal.gate}
                {display.samples ? ` · ${display.samples.toLocaleString()} paired samples` : ""}
              </p>
            </article>
          );
        })}
      </div>

      <details className="mt-4 rounded-xl border border-border/60 bg-surface/40 p-3">
        <summary className="cursor-pointer text-xs font-medium text-foreground">
          Incremental component contrasts
        </summary>
        {incremental.length ? (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[640px] text-xs">
              <thead>
                <tr className="text-left text-muted-foreground">
                  <th className="pb-2 font-normal">Contrast</th>
                  <th className="pb-2 text-right font-normal">Tokens</th>
                  <th className="pb-2 text-right font-normal">Time</th>
                  <th className="pb-2 text-right font-normal">Quality</th>
                  <th className="pb-2 text-right font-normal">MCP adoption</th>
                </tr>
              </thead>
              <tbody>
                {incremental.map((contrast) => (
                  <tr key={contrast.contrast_id} className="border-t border-border/50">
                    <td className="py-2 font-mono text-foreground">{contrast.contrast_id}</td>
                    <td className="py-2 text-right tabular-nums text-foreground">{contrastValue(contrast, "tokens")}</td>
                    <td className="py-2 text-right tabular-nums text-foreground">{contrastValue(contrast, "speed")}</td>
                    <td className="py-2 text-right tabular-nums text-foreground">{contrastValue(contrast, "quality")}</td>
                    <td className="py-2 text-right tabular-nums text-muted-foreground">
                      {contrast.mcp_adoption.adoption_percent == null
                        ? "Not measured"
                        : percent(contrast.mcp_adoption.adoption_percent)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-3 text-xs text-muted-foreground">
            Not measured. C1−C0, C2−C1, C3−C2, and C4−C3 will appear after a completed run.
          </p>
        )}
      </details>

      {report ? <p className="mt-3 text-xs leading-5 text-muted-foreground">{report.statement}</p> : null}
    </section>
  );
}

function HarnessResult({ report }: { report: HarnessBenchmarkReport }) {
  const name = report.harness === "claude_code" ? "Claude Code" : "Codex";
  return (
    <div className="rounded-xl border border-border/60 bg-surface-2/40 p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h4 className="text-sm font-medium text-foreground">{name}</h4>
        <span className={cn("text-lg font-semibold tabular-nums", report.tokens.savings_fraction > 0 ? "text-foreground" : "text-danger")}>
          {formatPct(report.tokens.savings_fraction)}
        </span>
      </div>
      <p className="mt-1 text-[11px] text-muted-foreground">
        95% CI {formatPct(report.tokens.confidence_low)} to {formatPct(report.tokens.confidence_high)} · {formatNumber(report.tokens.pairs)} pairs
      </p>
      <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
        <Metric label="Brain off" value={formatNumber(report.tokens.control_tokens)} />
        <Metric label="Brain on" value={formatNumber(report.tokens.treatment_tokens)} />
        <Metric label="Saved" value={formatNumber(report.tokens.saved_tokens)} />
      </dl>
      <p className="mt-3 text-[11px] text-muted-foreground">
        Quality {formatPct(report.quality.control_success_fraction)} off / {formatPct(report.quality.treatment_success_fraction)} on · lower bound {formatPct(report.quality.one_sided_confidence_low)}
      </p>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-medium tabular-nums text-foreground">{value}</dd>
    </div>
  );
}

function BenchmarkResult({ project, benchmark }: { project: ProjectDashboard; benchmark: TokenBenchmarkSummary }) {
  const official = benchmark.status === "proven";
  return (
    <article className="rounded-2xl border border-border/60 bg-surface-2/30 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-medium text-foreground">{project.display_name}</h3>
          <p className="mt-0.5 text-[11px] text-muted-foreground">Run {benchmark.run_id}</p>
        </div>
        <StatusBadge status={benchmark.status} />
      </div>

      <p className="mt-4 max-w-5xl text-sm leading-6 text-foreground">{benchmark.statement}</p>

      {benchmark.overall ? (
        <div className="mt-4 rounded-xl border border-border/60 bg-surface/60 p-4">
          <p className="text-xs text-muted-foreground">
            {official ? "Official combined saving" : "Observed combined estimate — not an official savings claim"}
          </p>
          <div className="mt-1 flex flex-wrap items-end gap-x-4 gap-y-1">
            <span className={cn("text-3xl font-semibold tabular-nums", official ? "text-success" : "text-foreground")}>
              {formatPct(benchmark.overall.savings_fraction)}
            </span>
            <span className="pb-1 text-xs text-muted-foreground">
              95% CI {formatPct(benchmark.overall.confidence_low)} to {formatPct(benchmark.overall.confidence_high)}
            </span>
          </div>
          <dl className="mt-3 grid gap-3 sm:grid-cols-3">
            <Metric label="Native tokens · brain off" value={formatNumber(benchmark.overall.control_tokens)} />
            <Metric label="Native tokens · brain on" value={formatNumber(benchmark.overall.treatment_tokens)} />
            <Metric label="Absolute tokens saved" value={formatNumber(benchmark.overall.saved_tokens)} />
          </dl>
        </div>
      ) : null}

      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        {benchmark.harnesses.map((report) => (
          <HarnessResult key={report.harness} report={report} />
        ))}
      </div>

      {benchmark.metadata ? (
        <dl className="mt-4 grid gap-2 text-[11px] text-muted-foreground sm:grid-cols-2 lg:grid-cols-4">
          <Metric label="Suite" value={`${benchmark.metadata.tasks} tasks · ${benchmark.metadata.repeats} repeats`} />
          <Metric label="Models" value={`Claude ${benchmark.metadata.models.claude_code ?? "unknown"} · Codex ${benchmark.metadata.models.codex ?? "unknown"}`} />
          <Metric label="Fixture" value={benchmark.metadata.repository_commit.slice(0, 12)} />
          <Metric label="Frozen snapshot" value={benchmark.metadata.frozen_snapshot_sha256.slice(0, 12)} />
        </dl>
      ) : null}

      <details className="mt-4 rounded-xl border border-border/60 bg-surface/40 p-3">
        <summary className="cursor-pointer text-xs font-medium text-foreground">Audit gates</summary>
        <ul className="mt-3 space-y-2">
          {benchmark.validity_checks.map((check) => (
            <li key={check.name} className="flex items-start justify-between gap-3 text-xs">
              <span className="font-mono text-foreground">{check.name}</span>
              <span className={cn("text-right", check.passed ? "text-success" : "text-danger")}>
                {check.passed ? "Pass" : "Fail"} · {check.detail}
              </span>
            </li>
          ))}
        </ul>
        {benchmark.pair_audit?.length ? (
          <div className="mt-4 overflow-x-auto border-t border-border/60 pt-3">
            <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Per-task matched pairs</p>
            <table className="w-full min-w-[680px] text-xs">
              <thead>
                <tr className="text-left text-muted-foreground">
                  <th className="pb-2 font-normal">Task</th>
                  <th className="pb-2 font-normal">Harness</th>
                  <th className="pb-2 text-right font-normal">Repeat</th>
                  <th className="pb-2 text-right font-normal">Off</th>
                  <th className="pb-2 text-right font-normal">On</th>
                  <th className="pb-2 text-right font-normal">Grades</th>
                </tr>
              </thead>
              <tbody>
                {benchmark.pair_audit.map((pair) => (
                  <tr key={`${pair.task_id}-${pair.harness}-${pair.repeat}`} className="border-t border-border/50">
                    <td className="py-2 font-mono text-foreground">{pair.task_id}</td>
                    <td className="py-2 text-muted-foreground">{pair.harness === "claude_code" ? "Claude Code" : "Codex"}</td>
                    <td className="py-2 text-right tabular-nums text-muted-foreground">{pair.repeat}</td>
                    <td className="py-2 text-right tabular-nums text-foreground">{formatNumber(pair.control_tokens)}</td>
                    <td className="py-2 text-right tabular-nums text-foreground">{formatNumber(pair.treatment_tokens)}</td>
                    <td className="py-2 text-right text-muted-foreground">
                      {pair.control_grade} / {pair.treatment_grade}
                      {pair.treatment_critical_regression ? " · critical" : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </details>
    </article>
  );
}

export function MeasuredTokenSavingsPanelView({
  projects,
  loading = false,
}: {
  projects: ProjectDashboard[];
  loading?: boolean;
}) {
  return (
    <Surface variant="elevated" className="p-5">
      <SectionHeader
        title="Measured token savings"
        description="Paired brain-off vs brain-on native token counts, gated by blind answer quality"
      />
      {loading ? (
        <Skeleton className="mt-4 h-72 w-full rounded-2xl" />
      ) : (
        <div className="mt-4 space-y-4">
          {projects.map((project) => (
            <div key={project.project_id} className="space-y-4">
              <ThreeGoalResults project={project} report={project.benchmark_goals} />
              {project.token_benchmark ? (
                <BenchmarkResult project={project} benchmark={project.token_benchmark} />
              ) : (
              <div className="rounded-2xl border border-dashed border-border p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="font-medium text-foreground">{project.display_name}</h3>
                  <span className="rounded-full border border-border bg-muted/40 px-2.5 py-1 text-xs text-muted-foreground">No benchmark</span>
                </div>
                <p className="mt-3 text-sm text-muted-foreground">
                  No controlled benchmark has been published. Delivery totals are retained below, but no savings percentage is inferred from them.
                </p>
              </div>
              )}
            </div>
          ))}
        </div>
      )}
    </Surface>
  );
}

export function TokenSavingsPanel() {
  const { data, isLoading } = useDashboard();
  return <MeasuredTokenSavingsPanelView projects={data?.projects ?? []} loading={isLoading} />;
}
