import { render, screen, within } from "@testing-library/react";
import { expect, test } from "vitest";

import type {
  BenchmarkStatus,
  ProjectDashboard,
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

function project(tokenBenchmark: TokenBenchmarkSummary | null): ProjectDashboard {
  return {
    project_id: "project-1",
    display_name: "Agent Brain",
    token_benchmark: tokenBenchmark,
  } as ProjectDashboard;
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
