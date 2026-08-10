import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

/**
 * Search bridge — runs a query through the brain's own retrieval and returns the explanation.
 *
 * The Retrieval panel showed which channels *exist* and could never show what they *did*. Every
 * number a results view needs already existed inside `brain explain`: the fused rank, each
 * channel's own rank, and a sentence saying which channel found the hit. Only the renderer was
 * missing, and this is the half of it that runs on the server.
 *
 * **Local only, deliberately.** Unlike the snapshot bridge there is no Redis fallback: a search is
 * a live query against the ledger on this machine, and there is nothing sensible to serve from a
 * cached snapshot. On a deployment without `BRAIN_EXECUTABLE` this returns `not-configured` rather
 * than pretending, so the panel can say "searching needs the local brain" instead of failing.
 */

export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * `brain explain` runs the same fused retrieval a session does — three channels plus RRF — so it is
 * bounded by the corpus rather than by the query. Measured at a few seconds on 144k events; the
 * ceiling is generous because a timeout here reads to the user as "no results" rather than "too
 * slow", which is the more misleading of the two.
 */
const SPAWN_TIMEOUT_MS = 45_000;
const SPAWN_MAX_BUFFER = 16 * 1024 * 1024;

/** Long enough for a real question, short enough that the argument list stays a sane size. */
const MAX_QUERY_CHARACTERS = 400;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = (searchParams.get("q") ?? "").trim();
  const project = (searchParams.get("project") ?? "").trim();

  if (!query) {
    return Response.json(
      { error: "empty-query", detail: "Pass ?q= with something to search for." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (query.length > MAX_QUERY_CHARACTERS) {
    return Response.json(
      {
        error: "query-too-long",
        detail: `Queries are capped at ${MAX_QUERY_CHARACTERS} characters.`,
      },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (!project) {
    return Response.json(
      { error: "no-project", detail: "Pass ?project= with a project id." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (!process.env.BRAIN_EXECUTABLE || !process.env.BRAIN_HOME) {
    return Response.json(
      {
        error: "not-configured",
        detail:
          "Searching runs the brain CLI locally and needs BRAIN_EXECUTABLE + BRAIN_HOME. The deployed dashboard reads a pushed snapshot and cannot query the ledger.",
      },
      { status: 501, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    // Arguments are passed as an array, never interpolated into a shell string — `execFile` does
    // not spawn a shell, so a query containing quotes or semicolons is a query, not a command.
    const { stdout } = await execFileAsync(
      process.env.BRAIN_EXECUTABLE,
      [
        "--brain-home",
        process.env.BRAIN_HOME,
        "explain",
        "--project",
        project,
        "--limit",
        searchParams.get("limit") ?? "10",
        "--json",
        query,
      ],
      {
        timeout: SPAWN_TIMEOUT_MS,
        maxBuffer: SPAWN_MAX_BUFFER,
        windowsHide: true,
      },
    );
    return Response.json(JSON.parse(stdout), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    return Response.json(
      { error: "search-failed", detail },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
