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

/**
 * One harness/hook pair over the last 7 days.
 *
 * The Rust side emits all six expected pairs whether or not they delivered, because absence is the
 * finding: a pooled total showed "75 delivered" beside a green badge while Codex sat at zero on all
 * three hooks. `last_delivered_at` is RFC 3339 here, not the 9-element array the rest of the
 * snapshot uses for timestamps — it is serialised with `time::serde::rfc3339::option`.
 */
export interface DeliveryChannel {
  harness: string;
  event_name: string;
  deliveries: number;
  mean_tokens: number;
  max_tokens: number;
  last_delivered_at: string | null;
}

export type SessionLifecycleState =
  | "active"
  | "stale_open"
  | "closed"
  | "historical_uninstrumented";

export type SessionChannelState =
  | "delivered"
  | "healthy_silence"
  | "failed"
  | "pending"
  | "not_requested"
  | "missing"
  | "boundary_stored"
  | "capture_caught_up"
  | "historical_uninstrumented";

export interface SessionChannelStatus {
  state: SessionChannelState;
  last_observed_at: string | null;
  detail: string;
}

export interface SessionStatus {
  harness: "claude-code" | "codex" | "hermes" | string;
  native_session_id: string;
  state: SessionLifecycleState;
  first_observed_at: string;
  last_observed_at: string;
  startup: SessionChannelStatus;
  prompt_push: SessionChannelStatus;
  mcp_pull: SessionChannelStatus;
  session_end: SessionChannelStatus;
  capture: SessionChannelStatus;
}

export interface SessionDashboard {
  active: SessionStatus[];
  stale_open: SessionStatus[];
  recent_closed: SessionStatus[];
  historical_uninstrumented: SessionStatus[];
  /** Optional so an older cached schema-v3 snapshot remains renderable. */
  unattributed_mcp?: UnattributedMcpSummary;
  truncated: boolean;
}

export interface UnattributedMcpSummary {
  requests: number;
  succeeded: number;
  failed: number;
  last_observed_at: string | null;
  window_days: number;
  truncated: boolean;
  detail: string;
}

export interface BrainAlert {
  code: string;
  severity: "critical" | "warning" | "info" | string;
  project_id: string | null;
  native_session_id: string | null;
  message: string;
  repair: string;
}

export type BenchmarkStatus =
  | "proven"
  | "inconclusive"
  | "quality_blocked"
  | "invalid";

export interface TokenEstimate {
  pairs: number;
  control_tokens: number;
  treatment_tokens: number;
  saved_tokens: number;
  savings_fraction: number;
  confidence_low: number;
  confidence_high: number;
  bootstrap_resamples: number;
  bootstrap_seed: number;
}

export interface QualityEstimate {
  pairs: number;
  control_success_fraction: number;
  treatment_success_fraction: number;
  difference: number;
  one_sided_confidence_low: number;
  critical_regressions: number;
}

export type GoalStatus =
  | "proven"
  | "inconclusive"
  | "regressed"
  | "invalid"
  | "not_run";

export type BenchmarkCondition = "c0" | "c1" | "c2" | "c3" | "c4";

export interface RatioOfSumsEstimate {
  samples: number;
  baseline_total: number;
  treatment_total: number;
  absolute_reduction: number;
  reduction_fraction: number;
  reduction_percent: number;
  confidence_low: number;
  confidence_high: number;
  confidence_low_percent: number;
  confidence_high_percent: number;
  bootstrap_resamples: number;
  bootstrap_seed: number;
}

export interface PassRateEstimate {
  samples: number;
  baseline_pass_fraction: number;
  treatment_pass_fraction: number;
  difference: number;
  difference_percentage_points: number;
  confidence_low: number;
  confidence_high: number;
  historical_difference: number | null;
  historical_confidence_low: number | null;
  critical_regressions: number;
}

export interface GoalEstimate<T> {
  status: GoalStatus;
  estimate: T | null;
  harness_estimates: Partial<Record<"claude_code" | "codex", T>>;
  invalid_reasons: string[];
}

export interface RetrievalContrastMetrics {
  precision_at_5_percent: number;
  recall_at_5_percent: number;
  citation_precision_percent: number;
  faithfulness_percent: number;
  cross_project_leakage_percent: number;
  stale_contradiction_percent: number;
}

export interface ThreeGoalContrastReport {
  contrast_id: string;
  baseline: BenchmarkCondition;
  treatment: BenchmarkCondition;
  tokens: GoalEstimate<RatioOfSumsEstimate>;
  speed: GoalEstimate<RatioOfSumsEstimate>;
  quality: GoalEstimate<PassRateEstimate>;
  retrieval: RetrievalContrastMetrics | null;
  intention_to_treat: {
    complete_pairs: number;
    missing_pairs: number;
    invalid_token_samples: number;
    invalid_time_samples: number;
    timed_out_samples: number;
    harness_failure_samples: number;
  };
  mcp_adoption: {
    assigned: number;
    called: number;
    adoption_percent: number | null;
  };
}

export interface ThreeGoalBenchmarkReport {
  schema_version: number;
  bootstrap_resamples: number;
  bootstrap_seed: number;
  statement: string;
  contrasts: ThreeGoalContrastReport[];
}

export interface HarnessBenchmarkReport {
  harness: "claude_code" | "codex";
  tokens: TokenEstimate;
  quality: QualityEstimate;
}

export interface ValidityCheck {
  name: string;
  passed: boolean;
  detail: string;
}

export interface BenchmarkMetadata {
  suite_id: string;
  repository_commit: string;
  brain_commit: string;
  frozen_snapshot_sha256: string;
  repeats: number;
  tasks: number;
  models: Partial<Record<"claude_code" | "codex", string>>;
  harness_versions: Partial<Record<"claude_code" | "codex", string>>;
}

export interface TokenBenchmarkSummary {
  schema_version: number;
  run_id: string;
  status: BenchmarkStatus;
  statement: string;
  completed_at: string;
  overall: TokenEstimate | null;
  harnesses: HarnessBenchmarkReport[];
  overall_quality: QualityEstimate | null;
  validity_checks: ValidityCheck[];
  metadata?: BenchmarkMetadata;
  pair_audit?: PairAudit[];
}

export interface PairAudit {
  task_id: string;
  harness: "claude_code" | "codex";
  repeat: number;
  control_tokens: number;
  treatment_tokens: number;
  control_grade: "pass" | "partial" | "fail";
  treatment_grade: "pass" | "partial" | "fail";
  treatment_critical_regression: boolean;
}

export interface HarnessProductionTokens {
  harness: "claude_code" | "codex";
  total_tokens: number;
  sessions: number;
  median_tokens_per_session: number;
  cached_share: number;
  output_share: number;
  brain_context_delivered: number;
  invalid_usage_records: number;
}

export interface ProductionTokenWindow {
  days: number;
  harnesses: HarnessProductionTokens[];
}

export interface ProductionTokenTrend {
  observational: true;
  statement: string;
  windows: ProductionTokenWindow[];
}

/**
 * Vector index coverage for one project.
 *
 * `model_installed` is separate from the counts deliberately. Zero embedded with no model is a
 * brain working exactly as designed on keyword search; zero embedded *with* a model is a backfill
 * that is not running. A count alone cannot tell those apart.
 */
export interface EmbeddingCoverage {
  model_installed: boolean;
  memories_embedded: number;
  memories_remaining: number;
  events_embedded: number;
  events_remaining: number;
}

/**
 * The consolidation queue for one project.
 *
 * `last_dead_letter` is carried because a count answers "is something stuck" and only the reason
 * answers "is it stuck on me or on the provider" — the difference between waiting out a rate limit
 * and fixing a bug.
 */
export interface ConsolidationQueue {
  pending: number;
  leased: number;
  completed: number;
  dead_letter: number;
  last_dead_letter: string | null;
}

/**
 * What the brain's memories are doing, as opposed to how many there are.
 *
 * A count says the brain is growing. These say whether it is being *used* — the distinction
 * between remembering and merely storing.
 */
export interface LifecycleSummary {
  never_retrieved: number;
  stale: number;
  unlinked: number;
  withdrawn: number;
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
  lifecycle: LifecycleSummary;
  consolidation: ConsolidationQueue;
  embeddings: EmbeddingCoverage;
  ledger_bytes: number;
  providers: ProviderState[];
  deliveries_today: DeliverySummary;
  deliveries_7d: DeliverySummary;
  deliveries_30d: DeliverySummary;
  delivery_channels: DeliveryChannel[];
  /** Optional so a cached schema-v1 snapshot renders No benchmark, never zero savings. */
  token_benchmark?: TokenBenchmarkSummary | null;
  /** Optional in cached schema-v2 snapshots. Missing means Not measured, never zero. */
  benchmark_goals?: ThreeGoalBenchmarkReport | null;
  /** Optional in cached schema-v2 snapshots. */
  sessions?: SessionDashboard;
  /** Optional so older snapshots render an unavailable observational view. */
  production_tokens?: ProductionTokenTrend;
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

export interface DeployedBinary {
  name: string;
  present: boolean;
  /** False when the file on disk is not what the deploy recorded writing. */
  matches_manifest: boolean;
  sha256: string | null;
}

/**
 * Whether the installed binaries match the source they were built from.
 *
 * Unlike the rest of the snapshot, `deployed_at` is an RFC 3339 string rather than a
 * `BrainTime` array: it originates in the deploy script's manifest, which PowerShell writes
 * as ISO text, and the Rust side round-trips it unchanged.
 */
export interface DeploymentDashboard {
  /** False when no deploy has ever run — "unknown", not "stale". */
  configured: boolean;
  status: "never" | "running" | "succeeded" | "failed";
  deployed_commit: string | null;
  deployed_branch: string | null;
  deployed_at: string | null;
  head_commit: string | null;
  /**
   * Rebuilding now would produce different binaries than the ones installed. Determined by
   * hashing the build inputs, so a docs-only commit does not raise it and an uncommitted
   * source edit does.
   */
  source_changed: boolean;
  /** Built from a working tree with uncommitted changes. */
  deployed_dirty: boolean;
  binaries: DeployedBinary[];
  drifted_binaries: string[];
  unreplaced_binaries: string[];
  error: string | null;
  /** The one bit worth alerting on. */
  up_to_date: boolean;
}

/**
 * How retrieval is configured, and which of its stages can actually fire.
 *
 * Mirrors `RetrievalDashboard` in `crates/brain-cli/src/dashboard.rs` by hand — nothing enforces
 * the correspondence, and a mismatch renders as plausible-looking wrong data.
 */
export interface RetrievalConfiguration {
  rrf_k: number;
  bm25_weight: number;
  vector_weight: number;
  graph_weight: number;
  fusion_depth: number;
  max_hits_per_session: number;
  rerank_depth: number;
}

export interface RetrievalChannel {
  name: string;
  weight: number;
  /** Whether this channel can contribute at all right now. */
  available: boolean;
  detail: string;
}

/**
 * Installed and on are separate booleans because they fail differently and both silently.
 * Installed-but-off is the normal state, and a reader shown only "installed" would reasonably
 * conclude their searches were being re-ranked when none of them were.
 */
export interface RerankState {
  installed: boolean;
  on_by_default: boolean;
  depth: number;
  measured_ms_per_candidate: number;
  detail: string;
}

/**
 * One hit from `brain explain --json`, which is a search plus the reason it ranked where it did.
 *
 * The per-channel ranks are `null` when that channel did not return the hit at all, and that is the
 * most informative thing on the row: a hit with `events_rank: null` and `memories_rank: null` was
 * found only by meaning or by shared evidence, which is exactly what the vector and graph channels
 * exist for and what a keyword-only search would have missed.
 */
export interface ExplainHit {
  title: string;
  /** "event" or "memory". */
  source: string;
  id: string;
  fused_rank: number;
  events_rank: number | null;
  memories_rank: number | null;
  rank_score: number;
  /** A sentence naming which channel found it — written by the CLI, rendered verbatim. */
  verdict: string;
}

export interface ExplainResult {
  project_id: string;
  query: string;
  /** False when no embedding model is installed, in which case the vector channel is absent. */
  vector_available: boolean;
  hits: ExplainHit[];
  query_plan: string[];
}

/**
 * Replay projections. Mirrors `crates/brain-cli/src/replay.rs`.
 *
 * Timestamps here are RFC 3339 strings, not the 9-element array the snapshot uses elsewhere — the
 * replay types serialise with `time::serde::rfc3339` because they are read by a route rather than
 * by the snapshot bridge.
 */
export interface ReplaySession {
  native_session_id: string;
  event_count: number;
  last_event_at: string;
}

/** One turn as the list renders it: a preview, and whether it is one. */
export interface ReplayTurn {
  event_id: string;
  event_type: string;
  harness: string;
  occurred_at: string;
  preview: string;
  characters: number;
  truncated: boolean;
}

export interface ReplayPage {
  native_session_id: string;
  /** The whole session, not the page — a pager with no total is a scroll bar with no thumb. */
  total_events: number;
  offset: number;
  limit: number;
  turns: ReplayTurn[];
}

/** One event whole, which is what expanding a citation fetches. Never a session. */
export interface ReplayEvent {
  event_id: string;
  native_session_id: string;
  event_type: string;
  harness: string;
  occurred_at: string;
  source_locator: string;
  git_branch: string | null;
  git_head: string | null;
  /** Null when the event carries no text — a state change rather than a turn. */
  content: string | null;
  payload: unknown;
}

export interface SearchError {
  error: string;
  detail: string;
}

export interface RetrievalDashboard {
  fusion: string;
  configuration: RetrievalConfiguration;
  channels: RetrievalChannel[];
  rerank: RerankState;
}

/**
 * Mirrors `ConfigDashboard` in `crates/brain-cli/src/config_panel.rs`.
 *
 * Every delivery defect this project has hit had the same shape: the configuration looked right
 * and the capability was absent. So no setting appears here without the fact that decides whether
 * it does anything — a path with whether that file exists, a provider with whether its variable
 * resolves. Render them as a pair or the panel is decoration.
 */
export interface HarnessWiring {
  harness: string;
  settings_path: string;
  settings_present: boolean;
  events: string[];
  hook_executable: string | null;
  hook_executable_present: boolean;
  /** Non-zero means a second brain entry on one event: it fires twice, and both compile. */
  duplicate_registrations: number;
  mcp: McpWiring | null;
  detail: string;
}

export interface McpWiring {
  config_path: string;
  server_name: string;
  command: string;
  command_present: boolean;
  /** Optional in cached schema-v2 snapshots. */
  configured?: boolean;
  /** Null means the harness does not expose connection approval read-only. */
  approved_or_connected?: boolean | null;
  status?: string;
}

export interface ScheduledJob {
  task_name: string;
  cadence: string;
  does: string;
  installed: boolean;
}

/**
 * A credential the brain expects in the environment — named, never valued. `present_in_this_session`
 * is the CLI's view; the service runs under Task Scheduler with its own environment, so a false
 * here is a question rather than a verdict and must be rendered as one.
 */
export interface CredentialBinding {
  provider: string;
  variable: string;
  present_in_this_session: boolean;
  detail: string;
}

export interface BudgetContract {
  normal_tokens: [number, number];
  hard_max_tokens: number;
  mid_session_tokens: number;
  mid_session_memories: number;
  max_pushes_per_session: number;
  detail: string;
}

export interface ConfigDashboard {
  harnesses: HarnessWiring[];
  schedule: ScheduledJob[];
  credentials: CredentialBinding[];
  budget: BudgetContract;
}

export interface DashboardSnapshot {
  schema_version: number;
  generated_at: BrainTime;
  brain_home: string;
  service: ServiceDashboard;
  deployment: DeploymentDashboard;
  projects: ProjectDashboard[];
  storage: StorageDashboard;
  health: HealthDashboard;
  retrieval: RetrievalDashboard;
  config: ConfigDashboard;
  /** Optional so cached schema-v2 snapshots remain renderable. */
  active_alerts?: BrainAlert[];
}
