import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

/**
 * Replay bridge — sessions, one page of a session, or one event in full.
 *
 * Three shapes behind one route because they are one thing from the reader's side: list what was
 * captured, walk a session, open a turn. Which one runs is decided by the parameters:
 *
 * | Parameters | Returns |
 * |---|---|
 * | `?project=` | the 25 most recent sessions |
 * | `?project=&session=` | one page of turns (`limit`, `offset`) |
 * | `?project=&event=` | one event whole — what expanding a citation fetches |
 *
 * **Paging is not an optimisation here, it is the reason the route can exist.** The largest
 * captured session in this brain is 16,078 events and serialises to 100 MB, because every stored
 * row carries the harness's original record beside the normalised one. `brain replay` projects the
 * list down to a preview per turn and drops the duplicate, which takes a hundred turns to ~32 KB.
 *
 * Local only, like the search bridge: a replay is a live read of the ledger on this machine, and
 * there is nothing sensible to serve from a pushed snapshot.
 */

export const dynamic = "force-dynamic";
export const revalidate = 0;

/** A projected read, not a retrieval — no embedding, no fusion. Seconds, not tens of seconds. */
const SPAWN_TIMEOUT_MS = 20_000;
const SPAWN_MAX_BUFFER = 16 * 1024 * 1024;

/**
 * The ceiling on one page.
 *
 * Above this the response stops being a page and starts being the session — which is the download
 * this route exists to avoid. A caller asking for more gets clamped rather than refused, because
 * the useful behaviour for "give me everything" is a full first page, not a 400.
 */
const MAX_PAGE = 500;

/** Session ids come from the ledger, but they arrive here as a query parameter — treat them as input. */
const ID_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const project = (searchParams.get("project") ?? "").trim();
  const session = (searchParams.get("session") ?? "").trim();
  const event = (searchParams.get("event") ?? "").trim();

  if (!project) {
    return bad("no-project", "Pass ?project= with a project id.");
  }
  if (session && !ID_PATTERN.test(session)) {
    return bad("bad-session", "That is not a session id this brain could have captured.");
  }
  if (event && !ID_PATTERN.test(event)) {
    return bad("bad-event", "That is not an event id.");
  }
  if (!process.env.BRAIN_EXECUTABLE || !process.env.BRAIN_HOME) {
    return Response.json(
      {
        error: "not-configured",
        detail:
          "Replay runs the brain CLI locally and needs BRAIN_EXECUTABLE + BRAIN_HOME. The deployed dashboard reads a pushed snapshot and cannot read the ledger.",
      },
      { status: 501, headers: { "Cache-Control": "no-store" } },
    );
  }

  const args = ["--brain-home", process.env.BRAIN_HOME, "replay", "--project", project];
  if (event) {
    args.push("--event", event);
  } else if (session) {
    const limit = clamp(searchParams.get("limit"), 100);
    const offset = Math.max(0, Number.parseInt(searchParams.get("offset") ?? "0", 10) || 0);
    args.push("--session", session, "--limit", String(limit), "--offset", String(offset));
  }
  args.push("--json");

  try {
    // `execFile`, not a shell — an id containing a quote is an id, not a command.
    const { stdout } = await execFileAsync(process.env.BRAIN_EXECUTABLE, args, {
      timeout: SPAWN_TIMEOUT_MS,
      maxBuffer: SPAWN_MAX_BUFFER,
      windowsHide: true,
    });
    const parsed = JSON.parse(stdout);
    if (event && parsed === null) {
      // The CLI prints `null` for an event this project's ledger does not hold — a citation into
      // another project, which is a miss and never a cross-project read.
      return Response.json(
        { error: "not-here", detail: "This project's ledger does not hold that event." },
        { status: 404, headers: { "Cache-Control": "no-store" } },
      );
    }
    return Response.json(parsed, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    return Response.json(
      { error: "replay-failed", detail },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}

function clamp(raw: string | null, fallback: number) {
  const parsed = Number.parseInt(raw ?? "", 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.min(parsed, MAX_PAGE);
}

function bad(error: string, detail: string) {
  return Response.json({ error, detail }, { status: 400, headers: { "Cache-Control": "no-store" } });
}
