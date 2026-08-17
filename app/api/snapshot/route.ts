import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { Redis } from "@upstash/redis";

const execFileAsync = promisify(execFile);

/**
 * Snapshot bridge — serves the brain's dashboard JSON to the client.
 *
 * Two sources, selected at runtime by environment so the same code runs in dev
 * and on Vercel:
 *
 *  - **Remote (prod / Vercel):** reads the latest snapshot from Upstash Redis,
 *    where `scripts/push-snapshot.mjs` on the brain host writes it every ~60s.
 *    This is what lets the dashboard run on Vercel, which cannot spawn the
 *    Windows brain CLI or read the local SQLite ledgers.
 *  - **Local (dev):** spawns `brain dashboard --brain-home <BRAIN_HOME>` and
 *    parses its JSON stdout. Cached 10s server-side to match the near-real-time poll target.
 *    Snapshot generation itself may take longer as the append-only corpus grows.
 *
 * In both modes the response body is the brain's JSON **verbatim** (shape:
 * `DashboardSnapshot`) — adding fields here would desync `lib/snapshot-types.ts`
 * from the Rust struct.
 *
 * Remote takes precedence when configured; otherwise local; otherwise the route
 * returns `not-configured`. The Upstash client is constructed lazily inside the
 * handler so `next build` cannot fail when Redis isn't provisioned yet.
 */

export const dynamic = "force-dynamic";
export const revalidate = 0;

const LOCAL_TTL_MS = 10_000;
/**
 * How long a fresh remote read is served without re-reading Upstash.
 *
 * The client polls every 30 s, so a 5 s cache (the old value) re-read Upstash on almost every
 * poll — six chances to fail per cycle per client, and rate-limit pressure that *causes* the
 * transient failures this cache is meant to absorb. 25 s means each poll is almost always a cache
 * hit, cutting Upstash reads ~5× and shrinking the window in which a blip can land.
 */
const REMOTE_TTL_MS = 25_000;
/**
 * How long after the last good read we keep serving it during upstream failures.
 *
 * A monitoring dashboard prefers stale-but-present over blank: the Projects section used to flip
 * to "No projects registered" on a single transient Upstash 502, which reads as a broken brain
 * and is nothing of the sort. We serve the last good payload (marked `X-Brain-Snapshot: stale`)
 * for this grace window, and only return 502 once it expires or if there has never been good data.
 *
 * Serverless caveat: this is module-level state, so it survives only across warm invocations of
 * the same function instance. A cold start during an outage still 502s — at which point the panel
 * renders an explicit "couldn't load" state rather than pretending there are no projects.
 */
const STALE_GRACE_MS = 5 * 60_000;
/**
 * Measured, not guessed: `brain dashboard` took 30.8 s warm and more than 45 s cold against the
 * 14 August 2026 corpus. It grew because the snapshot sizes `BRAIN_HOME` and the backup root by
 * walking them, so this ceiling rises with the corpus rather than staying still.
 *
 * The failure it caused is worth remembering: every local request 502'd with `brain-unreachable`,
 * which reads as "the binary is broken" and sends you to the wrong repo. Remote mode was
 * unaffected, so the deployed dashboard looked fine throughout.
 */
const SPAWN_TIMEOUT_MS = 240_000;
const SPAWN_MAX_BUFFER = 16 * 1024 * 1024;
const SNAPSHOT_KEY = "brain:snapshot";

type Mode = "remote" | "local";
type Cached = { at: number; mode: Mode; payload: unknown };
/** Fresh within TTL — the fast path. */
let fresh: Cached | null = null;
/** Last good payload, kept across failures for stale-while-error. */
let lastGood: Cached | null = null;

/** Wrap a payload as a Response, optionally flagging it as stale for the client. */
function respond(payload: unknown, status = 200, stale = false): Response {
  const headers: Record<string, string> = { "Cache-Control": "no-store" };
  if (stale) headers["X-Brain-Snapshot"] = "stale";
  return Response.json(payload, { status, headers });
}

/**
 * Resolve Upstash REST creds from either naming convention. Vercel's marketplace
 * integration provisions `KV_REST_API_*`; a directly-created Upstash DB uses
 * `UPSTASH_REDIS_REST_*`. Same values, different names — accept both.
 */
function redisConfig(): { url: string; token: string } | null {
  const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
  return url && token ? { url, token } : null;
}

function chooseMode(): Mode | "not-configured" {
  const requested = process.env.BRAIN_DASHBOARD_MODE;
  if (requested === "local") {
    return process.env.BRAIN_EXECUTABLE && process.env.BRAIN_HOME
      ? "local"
      : "not-configured";
  }
  if (requested === "remote") return redisConfig() ? "remote" : "not-configured";
  if (redisConfig()) return "remote";
  if (process.env.BRAIN_EXECUTABLE && process.env.BRAIN_HOME) return "local";
  return "not-configured";
}

/** Lazy constructor — never called at module load, so missing env can't break the build. */
function getRedis(): Redis {
  // chooseMode() guarantees redisConfig() is non-null before this is called.
  return new Redis(redisConfig()!);
}

type Result = { status: number; body: unknown };

/**
 * When a fresh read fails or returns non-200, prefer the last good payload (stale-while-error)
 * over surfacing an error — a monitoring dashboard that blanks on a transient blip reads as
 * broken when it is merely behind. Falls back to the given error body only once the grace window
 * expires or there has never been good data.
 */
function staleOrError(
  mode: Mode,
  now: number,
  errorBody: unknown,
  errorStatus: number,
): Response {
  if (lastGood && lastGood.mode === mode && now - lastGood.at < STALE_GRACE_MS) {
    return respond(lastGood.payload, 200, true);
  }
  return respond(errorBody, errorStatus);
}

async function readRemote(): Promise<Result> {
  const data = await getRedis().get<unknown>(SNAPSHOT_KEY);
  if (data == null || data === "") {
    return {
      status: 503,
      body: {
        error: "no-snapshot-yet",
        detail:
          "Run scripts/push-snapshot.mjs on the brain host to populate Redis.",
      },
    };
  }
  // The Upstash client auto-deserializes JSON on read, so `data` is usually the
  // parsed object already. If a raw string was stored instead, parse it here.
  const payload = typeof data === "string" ? JSON.parse(data) : data;
  return { status: 200, body: payload };
}

async function readLocal(): Promise<Result> {
  const { stdout } = await execFileAsync(
    process.env.BRAIN_EXECUTABLE!,
    ["dashboard", "--brain-home", process.env.BRAIN_HOME!],
    {
      timeout: SPAWN_TIMEOUT_MS,
      maxBuffer: SPAWN_MAX_BUFFER,
      windowsHide: true,
    },
  );
  return { status: 200, body: JSON.parse(stdout) };
}

export async function GET() {
  const mode = chooseMode();
  if (mode === "not-configured") {
    return respond(
      {
        error: "not-configured",
        detail:
          "Set KV_REST_API_URL + KV_REST_API_TOKEN (Vercel Upstash integration) or UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN (remote), or BRAIN_EXECUTABLE + BRAIN_HOME (local), in your environment.",
      },
      500,
    );
  }

  const ttl = mode === "remote" ? REMOTE_TTL_MS : LOCAL_TTL_MS;
  const now = Date.now();

  // Fast path: a payload still fresh within TTL.
  if (fresh && fresh.mode === mode && now - fresh.at < ttl) {
    return respond(fresh.payload);
  }

  try {
    const { status, body } = mode === "remote" ? await readRemote() : await readLocal();
    if (status === 200) {
      // Freshness begins when generation completes, not when a potentially long local read starts.
      fresh = { at: Date.now(), mode, payload: body };
      lastGood = fresh;
      return respond(body);
    }
    // Upstream returned non-200 (e.g. no-snapshot-yet): don't serve as fresh.
    fresh = null;
    return staleOrError(mode, now, body, status);
  } catch (err) {
    fresh = null;
    const detail = err instanceof Error ? err.message : String(err);
    return staleOrError(
      mode,
      now,
      { error: "brain-unreachable", detail, mode },
      502,
    );
  }
}
