"use client";

import { Loader2, RotateCw } from "lucide-react";

import { cn } from "@/lib/utils";
import { useDashboard } from "@/lib/hooks/use-dashboard";
import { formatAbsolute, formatRelativeTime, parseBrainTime } from "@/lib/brain";
import { Button } from "@/components/ui/button";
import { Surface } from "@/components/ui/surface";
import { Skeleton } from "@/components/ui/skeleton";
import { CountUp } from "@/components/ui/count-up";

type Tone = "success" | "warning" | "danger";

const toneStyles: Record<Tone, string> = {
  success: "border-success/30 bg-success/10 text-success",
  warning: "border-warning/30 bg-warning/10 text-warning",
  danger: "border-danger/30 bg-danger/10 text-danger",
};

function deriveStatus(
  data: ReturnType<typeof useDashboard>["data"],
): { tone: Tone; label: string } | null {
  if (!data) return null;
  const missing =
    data.health.any_binary_missing ||
    data.service.tasks.some((t) => !t.installed);
  const stopped = data.service.tasks.some((t) => !t.running);
  if (data.health.capture_blocked || missing)
    return { tone: "danger", label: "Capture blocked" };
  if (stopped || !data.health.service_running)
    return { tone: "warning", label: "Service degraded" };
  return { tone: "success", label: "Healthy" };
}

export function DashboardHeader() {
  const { data, isLoading, isError, isFetching, refetch } = useDashboard();

  const status = isError
    ? { tone: "danger" as Tone, label: "Brain unreachable" }
    : deriveStatus(data);
  const generated = data ? parseBrainTime(data.generated_at) : null;
  const totalEvents =
    data?.projects.reduce((sum, p) => sum + p.persisted_events, 0) ?? 0;

  return (
    <Surface
      variant="elevated"
      className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex flex-wrap items-center gap-3">
        {status ? (
          <span
            className={cn(
              "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium",
              toneStyles[status.tone],
            )}
          >
            <span className="relative flex size-2">
              {status.tone === "success" ? (
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-success/50" />
              ) : null}
              <span className="relative inline-flex size-2 rounded-full bg-current" />
            </span>
            {status.label}
          </span>
        ) : (
          <Skeleton className="h-8 w-36 rounded-full" />
        )}

        {data ? (
          <p className="text-sm text-muted-foreground">
            {data.projects.length} projects ·{" "}
            <CountUp value={totalEvents} className="text-foreground" /> events
          </p>
        ) : null}
      </div>

      <div className="flex items-center gap-3">
        <div className="text-right">
          {generated ? (
            <>
              <p className="text-xs text-muted-foreground">
                Near-real-time · updated {formatRelativeTime(generated)}
              </p>
              <p className="text-[11px] text-muted-foreground/80">
                {formatAbsolute(generated)}
              </p>
            </>
          ) : (
            <Skeleton className="h-8 w-44" />
          )}
        </div>
        <Button
          variant="secondary"
          size="icon"
          aria-label="Refresh now"
          onClick={() => refetch()}
          disabled={isFetching || isLoading}
        >
          {isFetching ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <RotateCw className="size-4" />
          )}
        </Button>
      </div>
    </Surface>
  );
}
