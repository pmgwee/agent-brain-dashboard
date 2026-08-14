"use client";

import * as React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Loader2,
  ShieldCheck,
  XCircle,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { useDashboard } from "@/lib/hooks/use-dashboard";
import { useToast } from "@/components/ui/toast";
import { Surface } from "@/components/ui/surface";
import { SectionHeader } from "@/components/ui/section-header";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { BrainAlerts } from "@/features/alerts/brain-alerts";

type Tone = "success" | "info" | "danger";

interface TaskView {
  label: string;
  running: boolean;
  installed: boolean;
}

const toneMeta: Record<Tone, { icon: LucideIcon; chip: string; label: string }> = {
  success: { icon: CheckCircle2, chip: "text-success", label: "Running" },
  info: { icon: ShieldCheck, chip: "text-info", label: "Ready" },
  danger: { icon: XCircle, chip: "text-danger", label: "Missing" },
};

function taskTone(t: TaskView): Tone {
  if (!t.installed) return "danger";
  return t.running ? "success" : "info";
}

const FRIENDLY: Record<string, string> = {
  "AgentBrain.Service": "Service",
  "AgentBrain.Backup": "Backup",
  "AgentBrain.RestoreDrill": "Restore drill",
};

function BinaryChip({ label, ok }: { label: string; ok: boolean | null }) {
  if (ok === null) return null;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px]",
        ok
          ? "border-success/30 bg-success/10 text-success"
          : "border-danger/30 bg-danger/10 text-danger",
      )}
    >
      {ok ? (
        <CheckCircle2 className="size-3" aria-hidden="true" />
      ) : (
        <XCircle className="size-3" aria-hidden="true" />
      )}
      {label}
    </span>
  );
}

export function ServiceHealthPanel() {
  const { data, isLoading } = useDashboard();
  const { toast } = useToast();
  const [copying, setCopying] = React.useState(false);

  const tasks: TaskView[] =
    data?.service.tasks.map((t) => ({
      label: FRIENDLY[t.name] ?? t.name,
      running: t.running,
      installed: t.installed,
    })) ?? [];

  const needsRecovery =
    data?.health.capture_blocked ||
    data?.health.any_binary_missing ||
    tasks.some((t) => !t.installed) ||
    tasks.some((t) => !t.running) ||
    false;

  const recovery = data?.service.recovery_command ?? "";

  async function copyRecovery() {
    try {
      setCopying(true);
      await navigator.clipboard.writeText(recovery);
      toast({
        title: "Recovery command copied",
        description: "Paste it into an elevated PowerShell prompt.",
        variant: "success",
      });
    } catch {
      toast({
        title: "Couldn't copy",
        description: "Copy the command manually below.",
        variant: "danger",
      });
    } finally {
      setCopying(false);
    }
  }

  return (
    <Surface variant="elevated" className="p-5">
      <SectionHeader
        title="Service health"
        description="Windows Task Scheduler survival — tasks, binaries, and recovery"
      />

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {isLoading
          ? Array.from({ length: 3 }).map((_, i) => (
              <Card key={i}>
                <CardContent className="p-4">
                  <Skeleton className="h-5 w-24" />
                  <Skeleton className="mt-3 h-4 w-16" />
                </CardContent>
              </Card>
            ))
          : tasks.map((t) => {
              const tone = taskTone(t);
              const meta = toneMeta[tone];
              const Icon = meta.icon;
              return (
                <Card key={t.label}>
                  <CardContent className="flex items-center justify-between p-4">
                    <div>
                      <p className="text-sm font-medium tracking-tight text-foreground">
                        {t.label}
                      </p>
                      <p
                        className={cn(
                          "mt-1 inline-flex items-center gap-1.5 text-xs",
                          meta.chip,
                        )}
                      >
                        <span className="relative flex size-2">
                          {tone === "success" ? (
                            <span className="absolute inline-flex size-full animate-ping rounded-full bg-success/50" />
                          ) : null}
                          <span className="relative inline-flex size-2 rounded-full bg-current" />
                        </span>
                        {meta.label}
                      </p>
                    </div>
                    <Icon className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </CardContent>
                </Card>
              );
            })}
      </div>

      {data ? (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">Binaries:</span>
          <BinaryChip label="service" ok={data.service.binaries_present.service} />
          <BinaryChip label="brain" ok={data.service.binaries_present.brain} />
          <BinaryChip label="hook" ok={data.service.binaries_present.hook} />
          <BinaryChip label="mcp" ok={data.service.binaries_present.mcp} />
        </div>
      ) : null}

      {needsRecovery ? (
        <div
          role="alert"
          className="mt-4 rounded-2xl border border-danger/30 bg-danger/10 p-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle
              className="mt-0.5 size-5 shrink-0 text-danger"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-foreground">
                Scheduler task or binary missing — capture is at risk
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Run this in an elevated PowerShell prompt to reinstall the
                service and tasks:
              </p>
              <pre className="mt-2 max-h-48 overflow-auto rounded-xl border border-border/60 bg-surface/80 p-3 text-[11px] leading-relaxed text-muted-foreground">
                <code>{recovery}</code>
              </pre>
              <button
                type="button"
                onClick={copyRecovery}
                disabled={copying}
                className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-border/60 bg-surface-2 px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover-capable:hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/60 disabled:opacity-50"
              >
                {copying ? (
                  <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Copy className="size-3.5" aria-hidden="true" />
                )}
                Copy command
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <div className="mt-4">
        <BrainAlerts />
      </div>
    </Surface>
  );
}
