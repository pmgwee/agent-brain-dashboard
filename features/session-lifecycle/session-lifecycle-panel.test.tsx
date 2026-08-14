import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import type { ProjectDashboard, SessionStatus } from "@/lib/snapshot-types";

import { SessionLifecyclePanelView } from "./session-lifecycle-panel";

function channel(state: SessionStatus["startup"]["state"], detail = state) {
  return {
    state,
    last_observed_at: "2026-08-13T08:00:00Z",
    detail,
  };
}

function session(
  id: string,
  state: SessionStatus["state"],
  overrides: Partial<SessionStatus> = {},
): SessionStatus {
  return {
    harness: "codex",
    native_session_id: id,
    state,
    first_observed_at: "2026-08-13T07:00:00Z",
    last_observed_at: "2026-08-13T08:00:00Z",
    startup: channel("delivered"),
    prompt_push: channel("healthy_silence", "hook ran and correctly returned no context"),
    mcp_pull: channel("not_requested", "no on-demand pull was requested"),
    session_end: channel("not_requested"),
    capture: channel("not_requested"),
    ...overrides,
  };
}

function project(): ProjectDashboard {
  return {
    project_id: "project-1",
    display_name: "Agent Brain",
    sessions: {
      active: [session("active-session", "active")],
      stale_open: [session("stale-session", "stale_open", { startup: channel("missing") })],
      recent_closed: [
        session("closed-session", "closed", {
          session_end: channel("boundary_stored"),
          capture: channel("capture_caught_up"),
        }),
      ],
      historical_uninstrumented: [],
      unattributed_mcp: {
        requests: 8,
        succeeded: 8,
        failed: 0,
        last_observed_at: "2026-08-14T10:58:54Z",
        window_days: 7,
        truncated: false,
        detail: "MCP transport did not provide a native session ID.",
      },
      truncated: true,
    },
  } as ProjectDashboard;
}

describe("SessionLifecyclePanelView", () => {
  test("renders healthy silence and not requested as neutral states with timestamps", () => {
    render(<SessionLifecyclePanelView projects={[project()]} />);

    expect(screen.getByText("Healthy silence")).toHaveClass("text-info");
    expect(screen.getAllByText("Not requested")).not.toHaveLength(0);
    for (const state of screen.getAllByText("Not requested")) {
      expect(state).toHaveClass("text-muted-foreground");
      expect(state).not.toHaveClass("text-danger");
    }
    expect(screen.queryByText(/failed/i)).not.toBeInTheDocument();
    expect(screen.getByText(/This snapshot is bounded/)).toBeInTheDocument();
    expect(screen.getByText(/8 successful on-demand pulls/i)).toBeInTheDocument();
    expect(screen.getByText(/cannot be assigned to a specific session/i)).toBeInTheDocument();
  });

  test("switches between active, stale-open, and closed session tabs", () => {
    render(<SessionLifecyclePanelView projects={[project()]} />);

    expect(screen.getByText("active-session")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: /Stale open · 1/ }));
    expect(screen.getByText("stale-session")).toBeInTheDocument();
    expect(within(screen.getByRole("tabpanel")).getByText("Missing")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: /Closed · 1/ }));
    expect(screen.getByText("closed-session")).toBeInTheDocument();
    expect(screen.getByText("Boundary stored")).toBeInTheDocument();
    expect(screen.getByText("Capture caught up")).toBeInTheDocument();
  });

  test("renders a schema-v2 compatibility state instead of inventing zero sessions", () => {
    const oldProject = { project_id: "old", display_name: "Old snapshot" } as ProjectDashboard;
    render(<SessionLifecyclePanelView projects={[oldProject]} />);
    expect(screen.getByText(/telemetry is unavailable in this cached schema-v2 snapshot/i)).toBeInTheDocument();
  });
});
