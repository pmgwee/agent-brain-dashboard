"use client";

import * as React from "react";

export interface TooltipEntry {
  name?: string | number;
  value?: number | string;
  color?: string;
  fill?: string;
}

export interface ChartTooltipProps {
  active?: boolean;
  payload?: TooltipEntry[];
  label?: string | number;
  formatter?: (value: number | string | undefined) => string;
}

/**
 * Shared glass chart tooltip for recharts (spec §5.1/.glass). Pass a
 * `formatter` to render values (e.g. bytes). Used via
 * `<Tooltip content={<ChartTooltip formatter={formatBytes} />} />`.
 */
export function ChartTooltip({
  active,
  payload,
  label,
  formatter,
}: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="glass card-elevated rounded-xl border border-border/60 px-3 py-2 text-xs">
      {label !== undefined && label !== "" ? (
        <p className="mb-1 font-medium text-foreground">{String(label)}</p>
      ) : null}
      <div className="space-y-0.5">
        {payload.map((entry, i) => (
          <div
            key={i}
            className="flex items-center gap-2 text-muted-foreground"
          >
            <span
              className="size-2 shrink-0 rounded-full"
              style={{ background: entry.color ?? entry.fill }}
              aria-hidden="true"
            />
            <span>{entry.name}</span>
            <span className="ml-auto tabular-nums text-foreground">
              {formatter ? formatter(entry.value) : (entry.value ?? "—")}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
