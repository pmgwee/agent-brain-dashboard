import {
  CheckCircle2,
  CircleDashed,
  Clock3,
  MinusCircle,
  XCircle,
  type LucideIcon,
} from "lucide-react";

import { formatAbsolute } from "@/lib/brain";
import type {
  SessionChannelState,
  SessionChannelStatus,
  SessionStatus,
} from "@/lib/snapshot-types";
import { cn } from "@/lib/utils";

const CHANNELS: Array<[keyof Pick<SessionStatus, "startup" | "prompt_push" | "mcp_pull" | "session_end" | "capture">, string]> = [
  ["startup", "Startup"],
  ["prompt_push", "Prompt push"],
  ["mcp_pull", "MCP pull"],
  ["session_end", "SessionEnd"],
  ["capture", "Capture"],
];

const STATE: Record<
  SessionChannelState,
  { label: string; icon: LucideIcon; className: string }
> = {
  delivered: {
    label: "Delivered",
    icon: CheckCircle2,
    className: "border-success/30 bg-success/10 text-success",
  },
  healthy_silence: {
    label: "Healthy silence",
    icon: MinusCircle,
    className: "border-info/30 bg-info/10 text-info",
  },
  failed: {
    label: "Failed",
    icon: XCircle,
    className: "border-danger/30 bg-danger/10 text-danger",
  },
  pending: {
    label: "Pending",
    icon: Clock3,
    className: "border-warning/30 bg-warning/10 text-warning",
  },
  not_requested: {
    label: "Not requested",
    icon: MinusCircle,
    className: "border-border bg-muted/30 text-muted-foreground",
  },
  missing: {
    label: "Missing",
    icon: XCircle,
    className: "border-danger/30 bg-danger/10 text-danger",
  },
  boundary_stored: {
    label: "Boundary stored",
    icon: CheckCircle2,
    className: "border-success/30 bg-success/10 text-success",
  },
  capture_caught_up: {
    label: "Capture caught up",
    icon: CheckCircle2,
    className: "border-success/30 bg-success/10 text-success",
  },
  historical_uninstrumented: {
    label: "Historical — uninstrumented",
    icon: CircleDashed,
    className: "border-border bg-muted/30 text-muted-foreground",
  },
};

function harnessLabel(harness: string) {
  if (harness === "claude-code") return "Claude Code";
  if (harness === "codex") return "Codex";
  if (harness === "hermes") return "Hermes";
  return harness;
}

function ChannelChip({ label, status }: { label: string; status: SessionChannelStatus }) {
  const meta = STATE[status.state];
  const Icon = meta.icon;
  const observed = status.last_observed_at
    ? formatAbsolute(new Date(status.last_observed_at))
    : "No receipt";
  return (
    <div className="min-w-0 rounded-xl border border-border/60 bg-surface/50 p-3">
      <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <span
        className={cn(
          "mt-1.5 inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-[11px] font-medium",
          meta.className,
        )}
      >
        <Icon className="size-3" aria-hidden="true" />
        {meta.label}
      </span>
      <p className="mt-1.5 truncate text-[10px] text-muted-foreground" title={observed}>
        {observed}
      </p>
      <p className="mt-1 text-[10px] leading-4 text-muted-foreground" title={status.detail}>
        {status.detail}
      </p>
    </div>
  );
}

export function SessionRow({ session }: { session: SessionStatus }) {
  return (
    <article className="rounded-2xl border border-border/60 bg-surface-2/30 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-medium text-foreground">
              {harnessLabel(session.harness)}
            </h3>
            <span className="rounded-full border border-border bg-muted/30 px-2 py-0.5 text-[10px] capitalize text-muted-foreground">
              {session.state.replaceAll("_", " ")}
            </span>
          </div>
          <p className="mt-1 max-w-[32rem] truncate font-mono text-[11px] text-muted-foreground">
            {session.native_session_id}
          </p>
        </div>
        <p className="text-right text-[10px] text-muted-foreground">
          Last receipt<br />
          <span className="text-foreground">
            {formatAbsolute(new Date(session.last_observed_at))}
          </span>
        </p>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
        {CHANNELS.map(([key, label]) => (
          <ChannelChip key={key} label={label} status={session[key]} />
        ))}
      </div>
    </article>
  );
}
