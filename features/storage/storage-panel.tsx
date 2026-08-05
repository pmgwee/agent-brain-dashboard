"use client";

import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { HardDrive } from "lucide-react";

import { driveLabel, formatBytes, formatCompact } from "@/lib/brain";
import { useDashboard } from "@/lib/hooks/use-dashboard";
import type { DiskInfo } from "@/lib/snapshot-types";
import { Surface } from "@/components/ui/surface";
import { SectionHeader } from "@/components/ui/section-header";
import { Skeleton } from "@/components/ui/skeleton";
import { CountUp } from "@/components/ui/count-up";
import { ChartTooltip } from "@/components/ui/chart-tooltip";

function KpiTile({
  label,
  value,
  format,
  loading,
}: {
  label: string;
  value: number;
  format?: (n: number) => string;
  loading?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-border/60 bg-surface-2/50 p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      {loading ? (
        <Skeleton className="mt-2 h-7 w-24" />
      ) : (
        <p className="mt-1 text-xl font-semibold tracking-tight text-foreground">
          <CountUp value={value} format={format} />
        </p>
      )}
    </div>
  );
}

function DiskBar({ drive, available_bytes, total_bytes }: DiskInfo) {
  const used = Math.max(total_bytes - available_bytes, 0);
  const pct = total_bytes > 0 ? used / total_bytes : 0;
  return (
    <div>
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-foreground">{driveLabel(drive)}</span>
        <span className="text-muted-foreground tabular-nums">
          {formatBytes(available_bytes)} free of {formatBytes(total_bytes)}
        </span>
      </div>
      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-500"
          style={{ width: `${Math.min(pct * 100, 100)}%` }}
        />
      </div>
    </div>
  );
}

export function StoragePanel() {
  const { data, isLoading } = useDashboard();

  const brainBytes = data?.storage.brain_home_bytes ?? 0;
  const backupBytes = data?.storage.backup_root_bytes ?? null;
  const ledgerTotal =
    data?.projects.reduce((sum, p) => sum + p.ledger_bytes, 0) ?? 0;

  const ledgerData =
    data?.projects
      .map((p) => ({ name: p.display_name, bytes: p.ledger_bytes }))
      .sort((a, b) => b.bytes - a.bytes) ?? [];

  return (
    <Surface variant="elevated" className="p-5">
      <SectionHeader
        title="Storage"
        description="Brain home, backups, disk headroom, and ledger footprint"
      />

      {data?.health.capture_blocked ? (
        <span className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-danger/30 bg-danger/10 px-2 py-0.5 text-[11px] text-danger">
          <HardDrive className="size-3" aria-hidden="true" />
          Capture blocked
        </span>
      ) : null}

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <KpiTile
          label="Brain home"
          value={brainBytes}
          format={formatBytes}
          loading={isLoading}
        />
        <KpiTile
          label="Backups"
          value={backupBytes ?? 0}
          format={formatBytes}
          loading={isLoading}
        />
        <KpiTile
          label="Ledger total"
          value={ledgerTotal}
          format={formatBytes}
          loading={isLoading}
        />
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <DiskBar
          {...(data?.storage.brain_drive ?? {
            drive: "?",
            available_bytes: 0,
            total_bytes: 0,
          })}
        />
        {data?.storage.backup_drive ? (
          <DiskBar {...data.storage.backup_drive} />
        ) : (
          <div className="text-xs text-muted-foreground">No backup drive</div>
        )}
      </div>

      <div className="mt-6">
        <p className="mb-2 text-xs text-muted-foreground">Ledger size by project</p>
        <div className="h-[220px] w-full">
          {isLoading || ledgerData.length === 0 ? (
            <Skeleton className="h-full w-full rounded-xl" />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={ledgerData}
                layout="vertical"
                margin={{ top: 0, right: 16, bottom: 0, left: 0 }}
              >
                <XAxis
                  type="number"
                  tickFormatter={(v: number) => formatCompact(v)}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                  axisLine={{ stroke: "var(--border)" }}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={150}
                  tickFormatter={(v: string) =>
                    v.length > 18 ? `${v.slice(0, 17)}…` : v
                  }
                  tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: "var(--accent)", fillOpacity: 0.5 }}
                  content={<ChartTooltip formatter={(v) => formatBytes(Number(v))} />}
                />
                <Bar
                  dataKey="bytes"
                  fill="var(--primary)"
                  radius={[0, 6, 6, 0]}
                  maxBarSize={22}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </Surface>
  );
}
