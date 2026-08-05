"use client";

import * as React from "react";
import { create } from "zustand";

type RouteState = "idle" | "loading" | "done";

interface RouteProgressStore {
  state: RouteState;
  start: () => void;
  done: () => void;
}

/**
 * Top route-progress bar (spec §5.2). Two-stage: a slow `scaleX` creep while
 * loading (the click feels acknowledged), then a fast fill + fade on settle.
 *
 * `startRouteProgress()` is called from any nav `<Link onClick>`; the bar
 * auto-completes after a short settle window so it can never hang on a
 * same-route click.
 */
const useRouteProgress = create<RouteProgressStore>((set) => ({
  state: "idle",
  start: () => {
    set({ state: "loading" });
    window.setTimeout(() => set({ state: "done" }), 350);
  },
  done: () => set({ state: "done" }),
}));

/** Fire from anywhere to acknowledge a navigation. */
export function startRouteProgress() {
  useRouteProgress.getState().start();
}

export function RouteProgress() {
  const state = useRouteProgress((s) => s.state);

  React.useEffect(() => {
    if (state !== "done") return;
    // After the "done" fade, return to idle so the next nav can creep again.
    const t = window.setTimeout(
      () => useRouteProgress.setState({ state: "idle" }),
      600,
    );
    return () => window.clearTimeout(t);
  }, [state]);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-x-0 top-0 z-[70] h-0.5 overflow-hidden print:hidden"
    >
      <div className="route-bar h-full w-full" data-state={state} />
    </div>
  );
}
