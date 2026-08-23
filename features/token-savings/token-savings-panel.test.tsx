import { render, screen, within } from "@testing-library/react";
import { expect, test } from "vitest";

import type {
  BenchmarkStatus,
  ProjectDashboard,
  ThreeGoalBenchmarkReport,
  TokenBenchmarkSummary,
} from "@/lib/snapshot-types";
import { MeasuredTokenSavingsPanelView } from "./token-savings-panel";

function summary(status: BenchmarkStatus): TokenBenchmarkSummary {
  const statement = {
    proven:
      "Using exact provider-reported token counts across 320 matched Claude Code and Codex pairs, Second Brain reduced total tokens per matched task by 20.0% overall (95% CI 15.0-25.0%). Claude Code saved 18.0% and Codex saved 22.0%. The preregistered quality gate passed with zero critical regressions.",
    inconclusive:
      "This benchmark did not demonstrate a statistically reliable token saving. The measured interval includes zero; no savings percentage is claimed.",
    quality_blocked:
      "Lower token usage was observed, but the quality gate failed. No token-savings claim is valid for this run.",
    invalid:
      "This run cannot support a token-savings claim because condition_diff failed.",
  }[status];
  return {
    schema_version: 1,
    run_id: "019f0000-0000-7000-8000-000000000001",
    status,
    statement,
    completed_at: "2026-08-11T00:00:00Z",
    overall: {
      pairs: 320,
      control_tokens: 100_000,
      treatment_tokens: 80_000,
      saved_tokens: 20_000,
      savings_fraction: 0.2,
      confidence_low: status === "inconclusive" ? -0.01 : 0.15,
      confidence_high: 0.25,
      bootstrap_resamples: 10_000,
      bootstrap_seed: 42,
    },
    overall_quality: {
      pairs: 320,
      control_success_fraction: 0.96,
      treatment_success_fraction: status === "quality_blocked" ? 0.9 : 0.96,
      difference: status === "quality_blocked" ? -0.06 : 0,
      one_sided_confidence_low: status === "quality_blocked" ? -0.08 : -0.01,
      critical_regressions: 0,
    },
    harnesses: [
      harness("claude_code", 0.18),
      harness("codex", status === "quality_blocked" ? -0.05 : 0.22),
    ],
    validity_checks: [
      { name: "matrix_complete", passed: status !== "invalid", detail: "all pairs present" },
      { name: "native_usage_complete", passed: true, detail: "native counters complete" },
    ],
    metadata: {
      suite_id: "agent-brain-token-savings-v1",
      repository_commit: "737b362",
      brain_commit: "3bc145a",
      frozen_snapshot_sha256: "abc123",
      repeats: 5,
      tasks: 32,
      models: { claude_code: "glm-5.2", codex: "gpt-5.6" },
      harness_versions: { claude_code: "2.1.221", codex: "0.147.0" },
    },
    pair_audit: [
      {
        task_id: "memory-01",
        harness: "claude_code",
        repeat: 1,
        control_tokens: 1_000,
        treatment_tokens: 800,
        control_grade: "pass",
        treatment_grade: "pass",
        treatment_critical_regression: false,
      },
    ],
  };
}

function harness(harnessName: "claude_code" | "codex", savings: number) {
  return {
    harness: harnessName,
    tokens: {
      pairs: 160,
      control_tokens: 50_000,
      treatment_tokens: 50_000 * (1 - savings),
      saved_tokens: 50_000 * savings,
      savings_fraction: savings,
      confidence_low: savings - 0.03,
      confidence_high: savings + 0.03,
      bootstrap_resamples: 10_000,
      bootstrap_seed: 42,
    },
    quality: {
      pairs: 160,
      control_success_fraction: 0.96,
      treatment_success_fraction: 0.96,
      difference: 0,
      one_sided_confidence_low: -0.01,
      critical_regressions: 0,
    },
  };
}

function project(
  tokenBenchmark: TokenBenchmarkSummary | null,
  benchmarkGoals?: ThreeGoalBenchmarkReport,
): ProjectDashboard {
  return {
    project_id: "project-1",
    display_name: "Agent Brain",
    token_benchmark: tokenBenchmark,
    benchmark_goals: benchmarkGoals,
  } as ProjectDashboard;
}

function threeGoals(): ThreeGoalBenchmarkReport {
  const ratio = (reductionPercent: number) => ({
    samples: 320,
    baseline_total: 100_000,
    treatment_total: 100_000 - reductionPercent * 1_000,
    absolute_reduction: reductionPercent * 1_000,
    reduction_fraction: reductionPercent / 100,
    reduction_percent: reductionPercent,
    confidence_low: 0.05,
    confidence_high: 0.15,
    confidence_low_percent: 5,
    confidence_high_percent: 15,
    bootstrap_resamples: 10_000,
    bootstrap_seed: 42,
  });
  const passRate = {
    samples: 320,
    baseline_pass_fraction: 0.8,
    treatment_pass_fraction: 0.86,
    difference: 0.06,
    difference_percentage_points: 6,
    confidence_low: 0.02,
    confidence_high: 0.1,
    historical_difference: 0.07,
    historical_confidence_low: 0.05,
    critical_regressions: 0,
  };
  const contrast = (id: string, baseline: "c0" | "c1" | "c2" | "c3", treatment: "c1" | "c2" | "c3" | "c4") => ({
    contrast_id: id,
    baseline,
    treatment,
    tokens: { status: "proven" as const, estimate: ratio(12), harness_estimates: {}, invalid_reasons: [] },
    speed: { status: "proven" as const, estimate: ratio(11), harness_estimates: {}, invalid_reasons: [] },
    quality: { status: "proven" as const, estimate: passRate, harness_estimates: {}, invalid_reasons: [] },
    retrieval: null,
    intention_to_treat: {
      complete_pairs: 320,
      missing_pairs: 0,
      invalid_token_samples: 0,
      invalid_time_samples: 0,
      timed_out_samples: 0,
      harness_failure_samples: 0,
    },
    mcp_adoption: { assigned: 320, called: 240, adoption_percent: 75 },
  });
  return {
    schema_version: 3,
    bootstrap_resamples: 10_000,
    bootstrap_seed: 42,
    statement: "Each goal is evaluated independently.",
    contrasts: [
      contrast("c1_vs_c0", "c0", "c1"),
      contrast("c2_vs_c1", "c1", "c2"),
      contrast("c3_vs_c2", "c2", "c3"),
      contrast("c4_vs_c3", "c3", "c4"),
      contrast("c4_vs_c0", "c0", "c4"),
    ],
  };
}

test.each([
  ["proven", "Proven"],
  ["inconclusive", "Inconclusive"],
  ["quality_blocked", "Quality blocked"],
  ["invalid", "Invalid"],
] as const)("renders the %s evidence state", (status, label) => {
  render(<MeasuredTokenSavingsPanelView projects={[project(summary(status))]} />);
  expect(screen.getByText(label)).toBeInTheDocument();
  expect(screen.getByText(summary(status).statement)).toBeInTheDocument();
});

test("renders no benchmark instead of plausible zeroes for an old snapshot", () => {
  render(<MeasuredTokenSavingsPanelView projects={[project(null)]} />);
  expect(screen.getByText("No benchmark")).toBeInTheDocument();
  expect(screen.getByText(/No controlled benchmark has been published/i)).toBeInTheDocument();
});

test("shows exact off/on totals, confidence, and per-harness outcomes", () => {
  render(<MeasuredTokenSavingsPanelView projects={[project(summary("proven"))]} />);
  expect(screen.getByText("20.0%")).toBeInTheDocument();
  expect(screen.getByText("100,000")).toBeInTheDocument();
  expect(screen.getByText("80,000")).toBeInTheDocument();
  expect(screen.getAllByText("Claude Code").length).toBeGreaterThan(0);
  expect(screen.getAllByText("Codex").length).toBeGreaterThan(0);
  const audit = screen.getByText("Audit gates").closest("details");
  expect(audit).not.toBeNull();
  expect(within(audit!).getByText("matrix_complete")).toBeInTheDocument();
  expect(within(audit!).getByText("memory-01")).toBeInTheDocument();
});

test("keeps a failed harness visible instead of hiding it behind combined data", () => {
  render(<MeasuredTokenSavingsPanelView projects={[project(summary("quality_blocked"))]} />);
  expect(screen.getByText("-5.0%")).toBeInTheDocument();
  expect(screen.getByText("Quality blocked")).toBeInTheDocument();
});

test("renders three independent C4-C0 goals and all incremental component contrasts", () => {
  render(<MeasuredTokenSavingsPanelView projects={[project(summary("proven"), threeGoals())]} />);
  expect(screen.getByText("Net native tokens")).toBeInTheDocument();
  expect(screen.getByText("End-to-end coding time")).toBeInTheDocument();
  expect(screen.getByText("Final-answer quality")).toBeInTheDocument();
  expect(screen.getAllByText("12.0%").length).toBeGreaterThanOrEqual(1);
  expect(screen.getAllByText("11.0%").length).toBeGreaterThanOrEqual(1);
  expect(screen.getAllByText("+6.0 pp").length).toBeGreaterThanOrEqual(1);
  for (const id of ["c1_vs_c0", "c2_vs_c1", "c3_vs_c2", "c4_vs_c3"]) {
    expect(screen.getByText(id)).toBeInTheDocument();
  }
});

test("renders not-run three-goal results as Not measured, never zero", () => {
  render(<MeasuredTokenSavingsPanelView projects={[project(null)]} />);
  expect(screen.getAllByText("Not measured").length).toBeGreaterThanOrEqual(3);
  expect(screen.queryByText("0.0%")).not.toBeInTheDocument();
});
