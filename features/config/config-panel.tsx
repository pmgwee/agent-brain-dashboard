"use client";

import { cn } from "@/lib/utils";
import { useDashboard } from "@/lib/hooks/use-dashboard";
import type {
  ConfigDashboard,
  CredentialBinding,
  HarnessWiring,
  ScheduledJob,
} from "@/lib/snapshot-types";
import { SectionHeader } from "@/components/ui/section-header";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * A setting and the fact that decides whether it does anything, always rendered together.
 *
 * Every delivery defect here had one shape: configuration correct, capability absent. A hook
 * registered at a path the binaries had moved away from. A second registration double-firing. A
 * provider whose variable the service could not read. Each looked fine as a setting alone, which is
 * why nothing on this page shows a setting alone.
 */
function Wire({
  label,
  value,
  reaches,
  missingLabel = "missing",
}: {
  label: string;
  value: string;
  reaches: boolean;
  missingLabel?: string;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className="shrink-0 text-[11px] uppercase tracking-wide text-muted-foreground">{label}</span>
      <span className="flex min-w-0 items-baseline gap-2">
        <span className="truncate font-mono text-[11px] text-foreground" title={value}>
          {value}
        </span>
        <span
          className={cn(
            "shrink-0 rounded-md border px-1.5 py-0.5 text-[10px]",
            reaches
              ? "border-success/40 bg-success/10 text-success"
              : "border-danger/40 bg-danger/10 text-danger",
          )}
        >
          {reaches ? "on disk" : missingLabel}
        </span>
      </span>
    </div>
  );
}

function Harness({ harness }: { harness: HarnessWiring }) {
  return (
    <div className="space-y-2 rounded-lg border border-border/60 bg-surface-2/40 px-3 py-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm font-medium text-foreground">{harness.harness}</span>
        <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
          {harness.events.length > 0 ? harness.events.join(" · ") : "no hook registered"}
        </span>
      </div>

      {harness.hook_executable && (
        <Wire label="hook" value={harness.hook_executable} reaches={harness.hook_executable_present} />
      )}
      {harness.mcp && (
        <Wire label="mcp" value={harness.mcp.command} reaches={harness.mcp.command_present} />
      )}

      {harness.duplicate_registrations > 0 && (
        <p className="rounded-md border border-danger/40 bg-danger/10 px-2 py-1 text-[11px] leading-snug text-danger">
          {harness.duplicate_registrations} duplicate registration
          {harness.duplicate_registrations === 1 ? "" : "s"}. Every entry fires — each session start
          compiles a full orientation per registration, against a pipe that serves one client at a
          time. Re-run the installer; it replaces by binary name.
        </p>
      )}

      <p className="text-[11px] leading-snug text-muted-foreground">{harness.detail}</p>
    </div>
  );
}

function Job({ job }: { job: ScheduledJob }) {
  return (
    <div className="space-y-1 rounded-lg border border-border/60 bg-surface-2/40 px-3 py-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="flex items-center gap-2 text-sm font-medium text-foreground">
          <span
            role="img"
            aria-label={job.installed ? "installed" : "not installed"}
            className={cn(
              "size-2 shrink-0 rounded-full",
              job.installed ? "bg-success" : "bg-muted-foreground/40",
            )}
          />
          {job.task_name}
        </span>
        <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">{job.cadence}</span>
      </div>
      <p className="text-[11px] leading-snug text-muted-foreground">{job.does}</p>
    </div>
  );
}

/**
 * A credential is named, never valued.
 *
 * The status is deliberately three-state in wording rather than two-state in colour: the CLI reads
 * its own environment, and the service runs under Task Scheduler with a different one. "Not
 * readable here" is a question to check against a deferral reason, not a verdict that the key is
 * unset — and rendering it red would send someone to re-set a key that was never the problem.
 */
function Credential({ credential }: { credential: CredentialBinding }) {
  return (
    <div className="space-y-1 rounded-lg border border-border/60 bg-surface-2/40 px-3 py-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm font-medium text-foreground">{credential.provider}</span>
        <span className="flex shrink-0 items-baseline gap-2">
          <span className="font-mono text-[11px] text-muted-foreground">{credential.variable}</span>
          <span
            className={cn(
              "rounded-md border px-1.5 py-0.5 text-[10px]",
              credential.present_in_this_session
                ? "border-success/40 bg-success/10 text-success"
                : "border-border/60 bg-muted/50 text-muted-foreground",
            )}
          >
            {credential.present_in_this_session ? "resolves here" : "not readable here"}
          </span>
        </span>
      </div>
      <p className="text-[11px] leading-snug text-muted-foreground">{credential.detail}</p>
    </div>
  );
}

function Config({ config }: { config: ConfigDashboard }) {
  const uninstalled = config.schedule.filter((job) => !job.installed);
  return (
    <Card>
      <CardContent className="space-y-4 p-5">
        <div className="grid gap-2 sm:grid-cols-2">
          {config.harnesses.map((harness) => (
            <Harness key={harness.harness} harness={harness} />
          ))}
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          {config.schedule.map((job) => (
            <Job key={job.task_name} job={job} />
          ))}
        </div>

        {config.credentials.map((credential) => (
          <Credential key={credential.variable} credential={credential} />
        ))}

        <div className="rounded-lg border border-border/60 bg-surface-2/40 px-3 py-2.5">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-sm font-medium text-foreground">Context budget</span>
            <span className="shrink-0 tabular-nums text-[11px] text-muted-foreground">
              {config.budget.normal_tokens[0].toLocaleString()}–
              {config.budget.normal_tokens[1].toLocaleString()} normal ·{" "}
              {config.budget.hard_max_tokens.toLocaleString()} hard max
            </span>
          </div>
          <p className="mt-1 text-[11px] tabular-nums text-muted-foreground">
            mid-session: {config.budget.mid_session_tokens} tokens ·{" "}
            {config.budget.mid_session_memories} memories · at most{" "}
            {config.budget.max_pushes_per_session} pushes per session
          </p>
          <p className="mt-1 text-[11px] leading-snug text-muted-foreground">
            {config.budget.detail}
          </p>
        </div>

        {uninstalled.length > 0 && (
          <p className="text-[11px] leading-snug text-muted-foreground">
            {uninstalled.length === 1 ? "One job is" : `${uninstalled.length} jobs are`} not
            installed. Re-run <span className="font-mono">brain service install</span> — it replaces
            task definitions in place and preserves every ledger.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function ConfigSkeleton() {
  return (
    <Card>
      <CardContent className="space-y-4 p-5">
        <div className="grid gap-2 sm:grid-cols-2">
          {Array.from({ length: 2 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-lg" />
          ))}
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-16 rounded-lg" />
          ))}
        </div>
        <Skeleton className="h-20 rounded-lg" />
      </CardContent>
    </Card>
  );
}

export function ConfigPanel() {
  const { data, isLoading } = useDashboard();
  const config = data?.config;

  return (
    <div>
      <SectionHeader
        title="Configuration"
        description="What the brain is wired to do — and whether each wire reaches anything"
      />
      <div className="mt-4">{isLoading || !config ? <ConfigSkeleton /> : <Config config={config} />}</div>
    </div>
  );
}
