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
/**
 * Measured, not guessed: `brain dashboard` takes **18 s** against the current brain, and 10 s was
 * enough when it was written. It grew because the snapshot sizes `BRAIN_HOME` and the backup root
 * by walking them, so this ceiling rises with the corpus rather than staying still.
 *
 * The failure it caused is worth remembering: every local request 502'd with `brain-unreachable`,
 * which reads as "the binary is broken" and sends you to the wrong repo. Remote mode was
 * unaffected, so the deployed dashboard looked fine throughout.
 */
const SPAWN_TIMEOUT_MS = 45_000;
const SPAWN_MAX_BUFFER = 16 * 1024 * 1024;
const SNAPSHOT_KEY = "brain:snapshot";

type Mode = "remote" | "local";
type Cached = { at: number; mode: Mode; payload: unknown } | null;
let cache: Cached = null;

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
    return Response.json(
      {
        error: "not-configured",
        detail:
          "Set KV_REST_API_URL + KV_REST_API_TOKEN (Vercel Upstash integration) or UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN (remote), or BRAIN_EXECUTABLE + BRAIN_HOME (local), in your environment.",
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
