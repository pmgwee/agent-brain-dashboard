/**
 * TypeScript mirror of the Rust `DashboardSnapshot` emitted by
 * `brain dashboard --brain-home <path>`.
 *
 * Shape is verified against live ground-truth output (2026-08-05). Notes:
 *  - `time::OffsetDateTime` serializes as a 9-element numeric array, NOT an
 *    ISO string: [year, ordinalDay, hour, minute, second, nanosecond, ...offset].
 *    `BrainTime` captures that; `parseBrainTime` (lib/brain.ts) converts it.
 *  - `project_id` is a hyphenated UUID string.
 *  - `backup_drive.drive` / `backup_root` can carry a `\\?\` verbatim prefix.
 */

export type BrainTime = number[];

export interface TaskStatus {
  name: string;
  installed: boolean;
  running: boolean;
}

export interface BinariesPresent {
  service: boolean;
  brain: boolean;
  hook: boolean | null;
  mcp: boolean | null;
}

export interface ServiceDashboard {
  installed: boolean;
  tasks: TaskStatus[];
  binaries_present: BinariesPresent;
  backup_root: string | null;
  drill_root: string | null;
  recovery_command: string;
}

export interface HarnessCounts {
  claude_code: number;
  codex: number;
  hermes: number;
}

export interface ProviderState {
  /** Lower-cased provider name, e.g. "codegraph" | "llmwiki". */
  provider: string;
  enabled: boolean;
  usable: boolean;
  detail: string;
}

export interface DeliverySummary {
  deliveries: number;
  total_tokens: number;
  max_tokens: number;
  mean_tokens: number;
}

export interface ProjectDashboard {
  project_id: string;
  display_name: string;
  healthy: boolean;
  persisted_events: number;
  events_by_harness: HarnessCounts;
  latest_event_at: BrainTime | null;
  backlog_bytes: number;
  quarantined_records: number;
  unresolved_capture_gaps: number;
  active_schema_drifts: number;
  memory_records: number;
  ledger_bytes: number;
  providers: ProviderState[];
  deliveries_today: DeliverySummary;
  deliveries_7d: DeliverySummary;
  deliveries_30d: DeliverySummary;
}

export interface DiskInfo {
  drive: string;
  available_bytes: number;
  total_bytes: number;
}

export interface StorageDashboard {
  brain_home_bytes: number;
  backup_root_bytes: number | null;
  brain_drive: DiskInfo;
  backup_drive: DiskInfo | null;
}

export interface HealthDashboard {
  healthy_projects: number;
  unhealthy_projects: number;
  capture_blocked: boolean;
  service_running: boolean;
  any_binary_missing: boolean;
}

export interface DashboardSnapshot {
  schema_version: number;
  generated_at: BrainTime;
  brain_home: string;
  service: ServiceDashboard;
  projects: ProjectDashboard[];
  storage: StorageDashboard;
  health: HealthDashboard;
}
