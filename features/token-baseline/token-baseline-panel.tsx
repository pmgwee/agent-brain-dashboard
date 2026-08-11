"use client";

import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Gauge } from "lucide-react";

import { formatCompact, formatNumber } from "@/lib/brain";
import { useDashboard } from "@/lib/hooks/use-dashboard";
import { Surface } from "@/components/ui/surface";
import { SectionHeader } from "@/components/ui/section-header";
import { Skeleton } from "@/components/ui/skeleton";
import { CountUp } from "@/components/ui/count-up";
import { ChartTooltip } from "@/components/ui/chart-tooltip";

const TOKEN_BUDGET = 1500;

function WindowTile({
  label,
  tokens,
  deliveries,
  loading,
}: {
  label: string;
  tokens: number;
  deliveries: number;
  loading?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-border/60 bg-surface-2/50 p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      {loading ? (
        <Skeleton className="mt-2 h-7 w-28" />
      ) : (
        <p className="mt-1 text-xl font-semibold tracking-tight text-foreground">
          <CountUp value={tokens} /> <span className="text-sm font-normal text-muted-foreground">tokens</span>
        </p>
      )}
      <p className="mt-0.5 text-[11px] text-muted-foreground">
        {loading ? "—" : `${formatNumber(deliveries)} deliveries`}
      </p>
    </div>
  );
}

export function ContextDeliveryPanel() {
  const { data, isLoading } = useDashboard();

  const sum = (key: "deliveries_today" | "deliveries_7d" | "deliveries_30d") =>
    data?.projects.reduce((acc, p) => acc + p[key].total_tokens, 0) ?? 0;
  const deliveries = (key: "deliveries_today" | "deliveries_7d" | "deliveries_30d") =>
    data?.projects.reduce((acc, p) => acc + p[key].deliveries, 0) ?? 0;

  const todayTokens = sum("deliveries_today");
  const weekTokens = sum("deliveries_7d");
  const monthTokens = sum("deliveries_30d");

  const windowData = [
    { window: "Today", tokens: todayTokens },
    { window: "7 days", tokens: weekTokens },
    { window: "30 days", tokens: monthTokens },
  ];

  const harnessData =
    data?.projects.map((p) => ({
      name: p.display_name,
      "Claude Code": p.events_by_harness.claude_code,
      Codex: p.events_by_harness.codex,
      Hermes: p.events_by_harness.hermes,
    })) ?? [];

  // Pool the per-project channel rows into one row per harness/hook. The Rust side already emits
  // every expected pair per project, so a pair missing here would mean a project-shaped hole, not a
  // harness-shaped one — which is why the merge starts from the emitted keys rather than a constant.
  const channels = (() => {
    const merged = new Map<
      string,
      { harness: string; event: string; deliveries: number; tokens: number; last: string | null }
    >();
    for (const project of data?.projects ?? []) {
      for (const channel of project.delivery_channels ?? []) {
        const key = `${channel.harness}|${channel.event_name}`;
        const row =
          merged.get(key) ??
          { harness: channel.harness, event: channel.event_name, deliveries: 0, tokens: 0, last: null };
        row.deliveries += channel.deliveries;
        row.tokens += channel.mean_tokens * channel.deliveries;
        if (channel.last_delivered_at && (!row.last || channel.last_delivered_at > row.last)) {
          row.last = channel.last_delivered_at;
        }
        merged.set(key, row);
      }
    }
    return [...merged.values()];
  })();

  const maxTokens =
    data?.projects.reduce(
      (m, p) => Math.max(m, p.deliveries_today.max_tokens),
      0,
    ) ?? 0;
  const capPct = Math.min(maxTokens / TOKEN_BUDGET, 1);

  return (
    <Surface variant="elevated" className="p-5">
      <SectionHeader
        title="Context delivery"
        description="Tokens injected by Second Brain, shown as delivery volume — not token savings"
      />

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <WindowTile label="Today" tokens={todayTokens} deliveries={deliveries("deliveries_today")} loading={isLoading} />
        <WindowTile label="Last 7 days" tokens={weekTokens} deliveries={deliveries("deliveries_7d")} loading={isLoading} />
        <WindowTile label="Last 30 days" tokens={monthTokens} deliveries={deliveries("deliveries_30d")} loading={isLoading} />
      </div>

      <div className="mt-5">
        <p className="mb-2 text-xs text-muted-foreground">
          Delivery channels, last 7 days — a total across harnesses cannot show one that has stopped
        </p>
        {isLoading ? (
          <Skeleton className="h-[128px] w-full rounded-xl" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] text-xs">
              <thead>
                <tr className="text-left text-muted-foreground">
                  <th className="pb-1.5 font-normal">Harness</th>
                  <th className="pb-1.5 font-normal">Hook</th>
                  <th className="pb-1.5 text-right font-normal">Deliveries</th>
                  <th className="pb-1.5 text-right font-normal">Mean tokens</th>
                  <th className="pb-1.5 text-right font-normal">Last</th>
                </tr>
              </thead>
              <tbody>
                {channels.map((c) => (
                  <tr key={`${c.harness}|${c.event}`} className="border-t border-border/50">
                    <td className="py-1.5 text-foreground">{c.harness}</td>
                    <td className="py-1.5 text-muted-foreground">{c.event}</td>
                    <td className="py-1.5 text-right tabular-nums">
                      {c.deliveries === 0 ? (
                        <span className="rounded-full bg-danger/15 px-2 py-0.5 text-danger">0</span>
                      ) : (
                        <span className="text-foreground">{formatNumber(c.deliveries)}</span>
                      )}
                    </td>
                    <td className="py-1.5 text-right tabular-nums text-muted-foreground">
                      {c.deliveries === 0 ? "—" : formatNumber(Math.round(c.tokens / c.deliveries))}
                    </td>
                    <td className="py-1.5 text-right tabular-nums text-muted-foreground">
                      {c.last ? new Date(c.last).toLocaleString() : "never"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <div>
          <p className="mb-2 text-xs text-muted-foreground">Events by harness</p>
          <div className="h-[220px] w-full">
            {isLoading || harnessData.length === 0 ? (
              <Skeleton className="h-full w-full rounded-xl" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={harnessData}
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
                    content={<ChartTooltip formatter={(v) => formatNumber(Number(v))} />}
                  />
                  <Bar dataKey="Claude Code" stackId="h" fill="var(--color-harness-claude-code)" maxBarSize={22} />
                  <Bar dataKey="Codex" stackId="h" fill="var(--color-harness-codex)" maxBarSize={22} />
                  <Bar dataKey="Hermes" stackId="h" fill="var(--color-harness-hermes)" maxBarSize={22} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="flex flex-col justify-center gap-4">
          <div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">
                Max delivery vs {formatNumber(TOKEN_BUDGET)}-token budget
              </span>
              <span className="tabular-nums text-foreground">
                {formatNumber(maxTokens)} / {formatNumber(TOKEN_BUDGET)}
              </span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className={cnBarFill(capPct)}
                style={{ width: `${capPct * 100}%` }}
              />
            </div>
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              {maxTokens > 0 && maxTokens <= TOKEN_BUDGET
                ? "Within budget — orientations stay compact."
                : "Over budget this period."}
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-border/60 bg-surface-2/50 p-3 text-xs text-muted-foreground">
            <Gauge className="size-4 text-primary" aria-hidden="true" />
            Orientations are delivered with cited context, capped at{" "}
            {formatNumber(TOKEN_BUDGET)} tokens.
          </div>
        </div>
      </div>

      <div className="mt-5">
        <p className="mb-2 text-xs text-muted-foreground">Tokens delivered by window</p>
        <div className="h-[180px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={windowData}
              margin={{ top: 0, right: 8, bottom: 0, left: 8 }}
            >
              <XAxis
                dataKey="window"
                tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                axisLine={{ stroke: "var(--border)" }}
                tickLine={false}
              />
              <YAxis
                type="number"
                tickFormatter={(v: number) => formatCompact(v)}
                tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={44}
              />
              <Tooltip
                cursor={{ fill: "var(--accent)", fillOpacity: 0.5 }}
                content={<ChartTooltip formatter={(v) => formatNumber(Number(v))} />}
              />
              <Bar dataKey="tokens" fill="var(--primary)" radius={[6, 6, 0, 0]} maxBarSize={72} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </Surface>
  );
}

function cnBarFill(pct: number) {
  // Under/over budget colouring via semantic tokens (no hardcoded hex).
  return pct >= 1
    ? "h-full rounded-full bg-danger transition-[width] duration-500"
    : "h-full rounded-full bg-success transition-[width] duration-500";
}
