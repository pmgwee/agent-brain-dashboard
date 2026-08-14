"use client";

import { AlertTriangle, CheckCircle2, ShieldAlert } from "lucide-react";

import { Surface } from "@/components/ui/surface";
import { useDashboard } from "@/lib/hooks/use-dashboard";
import type { BrainAlert } from "@/lib/snapshot-types";
import { cn } from "@/lib/utils";

const LABELS: Record<string, string> = {
  service_stopped: "Service stopped",
  binary_drift: "Binary drift",
  startup_context_unavailable: "Startup unavailable",
  reply_flush_unconfirmed: "Reply flush unconfirmed",
  prompt_push_failed: "Prompt push failed",
  mcp_pull_failed: "MCP pull failed",
  stale_open_session: "Stale-open session",
  capture_lag: "Capture lag",
};

export function BrainAlertsView({ alerts }: { alerts?: BrainAlert[] }) {
  if (!alerts) {
    return (
      <Surface className="border-dashed p-4 text-sm text-muted-foreground">
        Active alerts are unavailable in this cached schema-v2 snapshot.
      </Surface>
    );
  }
  if (alerts.length === 0) {
    return (
      <Surface className="border-success/30 bg-success/10 p-4">
        <p className="flex items-center gap-2 text-sm font-medium text-success">
          <CheckCircle2 className="size-4" aria-hidden="true" />
          No active lifecycle alerts
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Healthy silence and MCP not requested are intentionally neutral states.
        </p>
      </Surface>
    );
  }

  return (
    <section aria-label="Active brain alerts" className="space-y-2">
      {alerts.map((alert, index) => {
        const critical = alert.severity === "critical";
        const Icon = critical ? ShieldAlert : AlertTriangle;
        return (
          <Surface
            key={`${alert.code}-${alert.native_session_id ?? "global"}-${index}`}
            role="alert"
            className={cn(
              "p-4",
              critical
                ? "border-danger/30 bg-danger/10"
                : "border-warning/30 bg-warning/10",
            )}
          >
            <div className="flex items-start gap-3">
              <Icon
                className={cn("mt-0.5 size-4 shrink-0", critical ? "text-danger" : "text-warning")}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground">
                  {LABELS[alert.code] ?? alert.code.replaceAll("_", " ")}
                </p>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">{alert.message}</p>
                <p className="mt-2 text-xs leading-5 text-foreground">
                  <span className="font-medium">Repair:</span> {alert.repair}
                </p>
                {alert.native_session_id ? (
                  <p className="mt-2 truncate font-mono text-[10px] text-muted-foreground">
                    Session {alert.native_session_id}
                  </p>
                ) : null}
              </div>
            </div>
          </Surface>
        );
      })}
    </section>
  );
}

export function BrainAlerts() {
  const { data } = useDashboard();
  return <BrainAlertsView alerts={data?.active_alerts} />;
}
