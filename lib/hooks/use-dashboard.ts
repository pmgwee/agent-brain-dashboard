"use client";

import { useQuery } from "@tanstack/react-query";

import { fetchSnapshot } from "@/lib/brain";
import type { DashboardSnapshot } from "@/lib/snapshot-types";

/**
 * Live snapshot stream. Polls the API bridge every 30s; the bridge itself
 * caches the subprocess result 30s server-side, so polling is cheap.
 */
export function useDashboard() {
  return useQuery<DashboardSnapshot>({
    queryKey: ["dashboard-snapshot"],
    queryFn: ({ signal }) => fetchSnapshot(signal),
    staleTime: 30_000,
    refetchInterval: 30_000,
    refetchOnWindowFocus: false,
    retry: 1,
  });
}
