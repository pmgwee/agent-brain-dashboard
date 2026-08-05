import type { BrainTime, DashboardSnapshot } from "./snapshot-types";

/**
 * Client-side helpers for the dashboard: time conversion (the Rust side emits
 * `time::OffsetDateTime` as a numeric array), locale formatters, and the
 * snapshot fetcher that hits the local API bridge.
 *
 * These run client-side only — the dashboard pulls data via React Query after
 * mount, so dynamic "now"-derived strings never hit SSR markup (no hydration
 * mismatch, per spec §9.1).
 */

/**
 * Convert a brain timestamp to a Date.
 *
 * `time::OffsetDateTime` serializes (default serde) as a 9-element array:
 * [year, ordinalDay(1-366), hour, minute, second, nanosecond, ...offset].
 * The offset fields are 0 in practice (UTC), so we build a UTC date. Also
 * accepts an ISO string defensively in case the serde format changes later.
 */
export function parseBrainTime(
  t: BrainTime | string | null | undefined,
): Date | null {
  if (t == null) return null;

  if (typeof t === "string") {
    const d = new Date(t);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  const [year, ord, hour = 0, minute = 0, second = 0, nano = 0] = t;
  if (typeof year !== "number" || typeof ord !== "number") return null;
  const ms = Math.floor(nano / 1e6);
  // month=0 + ordinal day (1-based) yields the correct calendar date in UTC.
  const d = new Date(Date.UTC(year, 0, ord, hour, minute, second, ms));
  return Number.isNaN(d.getTime()) ? null : d;
}

const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

export function formatRelativeTime(
  date: Date | null,
  now: Date = new Date(),
): string {
  if (!date) return "never";
  const sec = Math.round((date.getTime() - now.getTime()) / 1000);
  const abs = Math.abs(sec);
  if (abs < 45) return "just now";
  const min = Math.round(sec / 60);
  if (Math.abs(min) < 60) return rtf.format(min, "minute");
  const hr = Math.round(min / 60);
  if (Math.abs(hr) < 24) return rtf.format(hr, "hour");
  const day = Math.round(hr / 24);
  if (Math.abs(day) < 14) return rtf.format(day, "day");
  return date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export function formatAbsolute(date: Date | null): string {
  if (!date) return "—";
  return date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export function formatBytes(bytes: number, decimals = 1): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const k = 1024;
  const units = ["B", "KB", "MB", "GB", "TB", "PB"];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), units.length - 1);
  const value = bytes / Math.pow(k, i);
  return `${value.toFixed(i === 0 ? 0 : decimals)} ${units[i]}`;
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat("en").format(n);
}

export function formatCompact(n: number): string {
  return new Intl.NumberFormat("en", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(n);
}

export function formatTokens(n: number): string {
  return new Intl.NumberFormat("en").format(Math.round(n));
}

/** Percent (0–100) with one decimal. */
export function formatPct(fraction: number, decimals = 1): string {
  if (!Number.isFinite(fraction)) return "—";
  return `${(fraction * 100).toFixed(decimals)}%`;
}

/** Strip the Windows `\\?\` verbatim prefix for display. */
export function cleanPath(p: string | null | undefined): string {
  if (!p) return "";
  return p.replace(/^\\\\\?\\/, "");
}

/** Drive letter only, e.g. "\\\\?\\D:" → "D:". */
export function driveLabel(p: string | null | undefined): string {
  const c = cleanPath(p);
  const m = c.match(/^([A-Za-z]:)/);
  return m ? m[1] : c || "?";
}

export async function fetchSnapshot(
  signal?: AbortSignal,
): Promise<DashboardSnapshot> {
  const res = await fetch("/api/snapshot", { signal, cache: "no-store" });
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = body?.error ?? body?.detail ?? detail;
    } catch {
      /* keep statusText */
    }
    throw new Error(`snapshot ${res.status}: ${detail}`);
  }
  return (await res.json()) as DashboardSnapshot;
}
