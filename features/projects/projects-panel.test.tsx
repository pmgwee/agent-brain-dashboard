import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";

/**
 * Pins the distinction the Projects panel draws between a *failed fetch* and a *brain with no
 * projects*. The regression: a transient snapshot 502 collapsed both into "No projects
 * registered", which sent the reader looking for a registration problem that did not exist.
 */

const mock = vi.hoisted(() => ({
  data: undefined as { projects: unknown[] } | undefined,
  isLoading: false,
  isError: false,
  refetch: (() => undefined) as () => void,
}));

vi.mock("@/lib/hooks/use-dashboard", () => ({
  useDashboard: () => mock,
}));

import { ProjectsPanel } from "./projects-panel";

beforeEach(() => {
  mock.data = undefined;
  mock.isLoading = false;
  mock.isError = false;
  mock.refetch = vi.fn();
});

test("a failed fetch shows 'Couldn't load projects' with a retry, not the registration prompt", () => {
  mock.isError = true;
  render(<ProjectsPanel />);
  expect(screen.getByText("Couldn't load projects")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /retry/i })).toBeInTheDocument();
  expect(screen.queryByText("No projects registered")).not.toBeInTheDocument();
});

test("a healthy brain with zero projects shows the registration prompt", () => {
  mock.data = { projects: [] };
  render(<ProjectsPanel />);
  expect(screen.getByText("No projects registered")).toBeInTheDocument();
  expect(screen.queryByText("Couldn't load projects")).not.toBeInTheDocument();
});

test("Retry triggers a refetch", () => {
  mock.isError = true;
  render(<ProjectsPanel />);
  fireEvent.click(screen.getByRole("button", { name: /retry/i }));
  expect(mock.refetch).toHaveBeenCalledTimes(1);
});

test("shows neither error nor empty prompt while loading", () => {
  mock.isLoading = true;
  render(<ProjectsPanel />);
  expect(screen.queryByText("Couldn't load projects")).not.toBeInTheDocument();
  expect(screen.queryByText("No projects registered")).not.toBeInTheDocument();
});
