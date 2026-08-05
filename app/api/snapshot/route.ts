import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

/**
 * Snapshot bridge — spawns `brain dashboard --brain-home <BRAIN_HOME>` and
 * caches the JSON server-side for TTL_MS so the client can poll freely without
 * hammering the ledger on every request.
 *
 * The brain CLI is a read-only aggregator; we run it with a hard timeout and
 * no shell (execFile) so the executable path is never interpreted.
 */

export const dynamic = "force-dynamic";
export const revalidate = 0;

const TTL_MS = 30_000;
const SPAWN_TIMEOUT_MS = 10_000;
const MAX_BUFFER = 16 * 1024 * 1024;

type Cached = { at: number; payload: unknown } | null;
let cache: Cached = null;

export async function GET() {
  const now = Date.now();
  if (cache && now - cache.at < TTL_MS) {
    return Response.json(cache.payload, {
      headers: { "Cache-Control": "no-store" },
    });
  }

  const exe = process.env.BRAIN_EXECUTABLE;
  const home = process.env.BRAIN_HOME;
  if (!exe || !home) {
    return Response.json(
      {
        error: "not-configured",
        detail:
          "BRAIN_EXECUTABLE and BRAIN_HOME must be set in .env.local",
      },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const { stdout } = await execFileAsync(
      exe,
      ["dashboard", "--brain-home", home],
      {
        timeout: SPAWN_TIMEOUT_MS,
        maxBuffer: MAX_BUFFER,
        windowsHide: true,
      },
    );
    const payload = JSON.parse(stdout);
    cache = { at: now, payload };
    return Response.json(payload, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    cache = null;
    const detail = err instanceof Error ? err.message : String(err);
    return Response.json(
      { error: "brain-unreachable", detail },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
