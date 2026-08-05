"use client";

import * as React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileWarning,
  GitCommitHorizontal,
  Loader2,
  Lock,
  PencilLine,
  XCircle,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { useDashboard } from "@/lib/hooks/use-dashboard";
import { Surface } from "@/components/ui/surface";
import { SectionHeader } from "@/components/ui/section-header";
import { Skeleton } from "@/components/ui/skeleton";
import type { DeploymentDashboard } from "@/lib/snapshot-types";

type Tone = "success" | "info" | "warning" | "danger";

const toneClass: Record<Tone, string> = {
  success: "border-success/30 bg-success/10 text-success",
  info: "border-info/30 bg-info/10 text-info",
  warning: "border-warning/30 bg-warning/10 text-warning",
  danger: "border-danger/30 bg-danger/10 text-danger",
};

interface Verdict {
  tone: Tone;
  icon: LucideIcon;
  label: string;
  detail: string;
}

/**
 * Collapse deployment state into the single thing worth reading at a glance.
 *
 * Ordered by what most needs attention, not by what is most likely: a failed build is worth
 * saying before a stale commit, and a binary nobody could replace is worth saying before
 * either. Only the first applicable verdict is shown; the rest of the panel carries the detail.
 */
function verdictFor(d: DeploymentDashboard): Verdict {
  if (!d.configured) {
    return {
      tone: "info",
      icon: FileWarning,
      label: "Not deployed",
      detail:
        "No deploy has run against this brain home, so there is nothing to compare against.",
    };
  }
  if (d.status === "running") {
    return {
      tone: "info",
      icon: Loader2,
      label: "Deploying",
      detail: "A build is in flight. The previous binaries stay live until it finishes.",
    };
  }
  if (d.status === "failed") {
    return {
      tone: "danger",
      icon: XCircle,
      label: "Last deploy failed",
      detail:
        "The build did not compile, so nothing was replaced — the previous deployment is still running.",
    };
  }
  if (d.drifted_binaries.length > 0) {
    return {
      tone: "danger",
      icon: AlertTriangle,
      label: "Binaries changed outside deploy",
      detail: `${d.drifted_binaries.join(", ")} no longer match what the deploy wrote.`,
    };
  }
  if (d.unreplaced_binaries.length > 0) {
    return {
      tone: "warning",
      icon: Lock,
      label: "Partly applied",
      detail: `${d.unreplaced_binaries.join(", ")} could not be replaced — a running process held the file.`,
    };
  }
  if (d.source_changed) {
    return {
      tone: "warning",
      icon: GitCommitHorizontal,
      label: "Source has changed",
      detail:
        "Rebuilding would produce different binaries than the ones installed. Commit the change, or run scripts/deploy.ps1 to install it now.",
    };
  }
  if (d.deployed_dirty) {
    return {
      tone: "info",
      icon: PencilLine,
      label: "Deployed from a dirty tree",
      detail:
        "Built with uncommitted changes, so the commit below does not fully identify what is running.",
    };
  }
  return {
    tone: "success",
    icon: CheckCircle2,
    label: "Up to date",
    detail: "Every installed binary matches the source it was built from.",
  };
}

function shortSha(sha: string | null): string {
  return sha ? sha.slice(0, 7) : "—";
}

function relativeTime(iso: string | null): string {
  if (!iso) return "never";
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return "unknown";
  const seconds = Math.max(0, Math.round((Date.now() - then) / 1000));
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.round(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)}h ago`;
  return `${Math.round(seconds / 86400)}d ago`;
}

function BinaryRow({
  name,
  present,
  matches,
}: {
  name: string;
  present: boolean;
  matches: boolean;
}) {
  const ok = present && matches;
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-border/50 bg-surface/60 px-3 py-2">
      <span className="font-mono text-[11px] text-muted-foreground">{name}</span>
      <span
        className={cn(
          "inline-flex items-center gap-1 text-[11px]",
          ok ? "text-success" : "text-danger",
        )}
      >
        {ok ? (
          <CheckCircle2 className="size-3" aria-hidden="true" />
        ) : (
          <XCircle className="size-3" aria-hidden="true" />
        )}
        {!present ? "missing" : matches ? "verified" : "drifted"}
      </span>
    </div>
  );
}

export function DeploymentPanel() {
  const { data, isLoading, isError } = useDashboard();

  // An unreachable brain is not a slow one. Falling back to the skeleton in both cases would
  // leave a dead brain looking like it is still loading, forever.
  if (!data) {
    return (
      <Surface variant="elevated" className="p-5">
        <SectionHeader
          title="Deployment"
          description="Whether the running binaries match the source they were built from"
        />
        {isLoading ? (
          <>
            <Skeleton className="mt-4 h-20 w-full" />
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-9 w-full" />
              ))}
            </div>
          </>
        ) : (
          <div
            role={isError ? "alert" : undefined}
            className={cn("mt-4 rounded-2xl border p-4", toneClass.danger)}
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              <div>
                <p className="text-sm font-medium text-foreground">
                  Deployment state unavailable
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  The brain could not be reached, so whether the installed binaries are current
                  is unknown.
                </p>
              </div>
            </div>
          </div>
        )}
      </Surface>
    );
  }

  const deployment = data.deployment;
  const verdict = verdictFor(deployment);
  const Icon = verdict.icon;

  return (
    <Surface variant="elevated" className="p-5">
      <SectionHeader
        title="Deployment"
        description="Whether the running binaries match the source they were built from"
      />

      <div
        role={verdict.tone === "danger" ? "alert" : undefined}
        className={cn("mt-4 rounded-2xl border p-4", toneClass[verdict.tone])}
      >
        <div className="flex items-start gap-3">
          <Icon
            className={cn(
              "mt-0.5 size-5 shrink-0",
              deployment.status === "running" && "animate-spin",
            )}
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-foreground">{verdict.label}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{verdict.detail}</p>
            {deployment.error ? (
              <pre className="mt-2 max-h-40 overflow-auto rounded-xl border border-border/60 bg-surface/80 p-3 text-[11px] leading-relaxed text-muted-foreground">
                <code>{deployment.error}</code>
              </pre>
            ) : null}
          </div>
        </div>
      </div>

      {deployment.configured ? (
        <>
          <dl className="mt-4 grid gap-3 sm:grid-cols-3">
            <div>
              <dt className="text-xs text-muted-foreground">Deployed commit</dt>
              <dd className="mt-0.5 font-mono text-sm tabular-nums text-foreground">
                {shortSha(deployment.deployed_commit)}
                {deployment.deployed_branch ? (
                  <span className="ml-1.5 font-sans text-xs text-muted-foreground">
                    on {deployment.deployed_branch}
                  </span>
                ) : null}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Source HEAD</dt>
              <dd
                className={cn(
                  "mt-0.5 font-mono text-sm tabular-nums",
                  deployment.source_changed ? "text-warning" : "text-foreground",
                )}
              >
                {shortSha(deployment.head_commit)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Last deploy</dt>
              <dd className="mt-0.5 text-sm tabular-nums text-foreground">
                {relativeTime(deployment.deployed_at)}
              </dd>
            </div>
          </dl>

          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {deployment.binaries.map((binary) => (
              <BinaryRow
                key={binary.name}
                name={binary.name}
                present={binary.present}
                matches={binary.matches_manifest}
              />
            ))}
          </div>
        </>
      ) : null}
    </Surface>
  );
}
