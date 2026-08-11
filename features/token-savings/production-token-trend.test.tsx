import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import type { ProjectDashboard } from "@/lib/snapshot-types";
import { ProductionTokenTrendView } from "./production-token-trend";

test("labels production totals observational and never makes a causal reduction claim", () => {
  const project = {
    project_id: "project-1",
    display_name: "Agent Brain",
    production_tokens: {
      observational: true,
      statement:
        "Observational production usage only; this view has no brain-off counterfactual and does not prove token savings.",
      windows: [
        {
          days: 30,
          harnesses: [
            {
              harness: "claude_code",
              total_tokens: 1_000,
              sessions: 2,
              median_tokens_per_session: 500,
              cached_share: 0.4,
              output_share: 0.1,
              brain_context_delivered: 100,
              invalid_usage_records: 0,
            },
            {
              harness: "codex",
              total_tokens: 2_000,
              sessions: 4,
              median_tokens_per_session: 500,
              cached_share: 0.5,
              output_share: 0.2,
              brain_context_delivered: 200,
              invalid_usage_records: 0,
            },
          ],
        },
      ],
    },
  } as ProjectDashboard;
  render(<ProductionTokenTrendView projects={[project]} />);
  expect(screen.getByText("Observational")).toBeInTheDocument();
  expect(screen.getByText(/no brain-off counterfactual/i)).toBeInTheDocument();
  expect(screen.queryByText(/reduced total tokens/i)).not.toBeInTheDocument();
  expect(screen.getByText("1,000")).toBeInTheDocument();
  expect(screen.getByText("2,000")).toBeInTheDocument();
});
