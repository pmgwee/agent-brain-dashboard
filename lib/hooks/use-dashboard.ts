"use client";

import { useQuery } from "@tanstack/react-query";

import { fetchSnapshot } from "@/lib/brain";
import type { DashboardSnapshot } from "@/lib/snapshot-types";

/**
 * Near-real-time snapshot stream. Ten seconds is a polling target, not a streaming guarantee;
 * the generated timestamp remains the authority when the producer or CLI is slower.
 */
export function useDashboard() {
  return useQuery<DashboardSnapshot>({
    queryKey: ["dashboard-snapshot"],
    queryFn: ({ signal }) => fetchSnapshot(signal),
    staleTime: 10_000,
    refetchInterval: 10_000,
    refetchOnWindowFocus: false,
    retry: 1,
  });
}
