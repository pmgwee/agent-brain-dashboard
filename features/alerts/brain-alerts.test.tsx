import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import type { BrainAlert } from "@/lib/snapshot-types";

import { BrainAlertsView } from "./brain-alerts";

function alert(code: string, repair: string, severity = "warning"): BrainAlert {
  return {
    code,
    severity,
    project_id: "project-1",
    native_session_id: "session-1",
    message: `${code} message`,
    repair,
  };
}

describe("BrainAlertsView", () => {
  test("renders exact repair guidance for operational failures", () => {
    const alerts = [
      alert("service_stopped", "Run brain service status, then brain service start.", "critical"),
      alert("binary_drift", "Run scripts/deploy.ps1 only when deployment is authorized."),
      alert("startup_context_unavailable", "Check Codex [hooks.state] trust first."),
      alert("reply_flush_unconfirmed", "Inspect the service pipe write and flush receipt."),
      alert("capture_lag", "Check source backlog and capture_caught_up receipts."),
    ];
    render(<BrainAlertsView alerts={alerts} />);

    expect(screen.getByText("Service stopped")).toBeInTheDocument();
    expect(screen.getByText(/scripts\/deploy\.ps1 only when deployment is authorized/)).toBeInTheDocument();
    expect(screen.getByText(/Codex \[hooks\.state\] trust first/)).toBeInTheDocument();
    expect(screen.getByText(/service pipe write and flush receipt/)).toBeInTheDocument();
    expect(screen.getByText(/capture_caught_up receipts/)).toBeInTheDocument();
  });

  test("treats an empty alert list as healthy and explains neutral states", () => {
    render(<BrainAlertsView alerts={[]} />);
    expect(screen.getByText("No active lifecycle alerts")).toBeInTheDocument();
    expect(screen.getByText(/Healthy silence and MCP not requested are intentionally neutral/)).toBeInTheDocument();
  });

  test("does not turn a cached schema-v2 snapshot into a false healthy state", () => {
    render(<BrainAlertsView alerts={undefined} />);
    expect(screen.getByText(/unavailable in this cached schema-v2 snapshot/)).toBeInTheDocument();
    expect(screen.queryByText("No active lifecycle alerts")).not.toBeInTheDocument();
  });
});
