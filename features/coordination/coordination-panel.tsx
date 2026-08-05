"use client";

import { Network } from "lucide-react";

import { Surface } from "@/components/ui/surface";
import { SectionHeader } from "@/components/ui/section-header";
import { EmptyState } from "@/components/ui/empty-state";

/**
 * Coordination (spec plan panel 6). The current snapshot does not carry active
 * leases/claims, so this renders a calm empty state until that data is wired.
 */
export function CoordinationPanel() {
  return (
    <Surface variant="elevated" className="p-5">
      <SectionHeader
        title="Coordination"
        description="Active leases, worktrees, and path claims"
      />
      <EmptyState
        icon={Network}
        title="No active coordination tasks"
        description="When agents acquire leases or claim paths during parallel work, they'll appear here."
      />
    </Surface>
  );
}
