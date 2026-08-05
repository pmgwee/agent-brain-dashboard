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
 *    parses its JSON stdout. Cached 30s server-side so polling is cheap.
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

const LOCAL_TTL_MS = 30_000;
const REMOTE_TTL_MS = 5_000;
const SPAWN_TIMEOUT_MS = 10_000;
const SPAWN_MAX_BUFFER = 16 * 1024 * 1024;
const SNAPSHOT_KEY = "brain:snapshot";

type Mode = "remote" | "local";
type Cached = { at: number; mode: Mode; payload: unknown } | null;
let cache: Cached = null;

function chooseMode(): Mode | "not-configured" {
  if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
    return "remote";
  }
  if (process.env.BRAIN_EXECUTABLE && process.env.BRAIN_HOME) {
    return "local";
  }
  return "not-configured";
}

/** Lazy constructor — never called at module load, so missing env can't break the build. */
function getRedis(): Redis {
  return new Redis({
    url: process.env.UPSTASH_REDIS_REST_URL!,
    token: process.env.UPSTASH_REDIS_REST_TOKEN!,
  });
}

type Result = { status: number; body: unknown };

async function readRemote(): Promise<Result> {
  const raw = await getRedis().get<string>(SNAPSHOT_KEY);
  if (!raw) {
    return {
      status: 503,
      body: {
        error: "no-snapshot-yet",
        detail:
          "Run scripts/push-snapshot.mjs on the brain host to populate Redis.",
      },
    };
  }
  return { status: 200, body: JSON.parse(raw) };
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
    return Response.json(
      {
        error: "not-configured",
        detail:
          "Set UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN (remote), or BRAIN_EXECUTABLE + BRAIN_HOME (local), in your environment.",
      },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }

  const ttl = mode === "remote" ? REMOTE_TTL_MS : LOCAL_TTL_MS;
  const now = Date.now();
  if (cache && cache.mode === mode && now - cache.at < ttl) {
    return Response.json(cache.payload, {
      headers: { "Cache-Control": "no-store" },
    });
  }

  try {
    const { status, body } = mode === "remote" ? await readRemote() : await readLocal();
    // Cache successes only; error states (e.g. no-snapshot-yet) should re-check.
    cache = status === 200 ? { at: now, mode, payload: body } : null;
    return Response.json(body, {
      status,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    cache = null;
    const detail = err instanceof Error ? err.message : String(err);
    return Response.json(
      { error: "brain-unreachable", detail, mode },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
