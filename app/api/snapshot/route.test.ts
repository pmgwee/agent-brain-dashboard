// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Pins the snapshot route's resilience contract, which exists because a single transient Upstash
 * read failure used to blank the whole dashboard:
 *
 *  - a healthy read serves the payload (200);
 *  - a read that fails *after* a prior success serves the last good payload, flagged stale, rather
 *    than 502 — this is the defect that made Projects render "No projects registered" during a
 *    brief blip;
 *  - a failure with no prior good data (cold start during a real outage) still returns 502;
 *  - a stale payload older than the grace window expires back to 502;
 *  - a request within TTL is served from cache without re-reading Upstash.
 *
 * `vi.resetModules()` + a dynamic import reset the route's module-level `fresh`/`lastGood` so every
 * test starts from a clean cache; `remote.get` is reassigned per test to drive the mocked Redis.
 */
const remote = vi.hoisted(() => ({
  // The key is the snapshot's Redis key; the mock ignores it but must accept it so the
  // route's `.get(SNAPSHOT_KEY)` call type-checks.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  get: (_key: string): Promise<unknown> => Promise.resolve(null),
}));

vi.mock("@upstash/redis", () => ({
  Redis: class {
    get = (key: string) => remote.get(key);
  },
}));

const PAYLOAD = {
  schema_version: 2,
  generated_at: [2026, 224, 12, 0, 0, 0, 0, 0, 0],
  brain_home: "C:/Users/quekm/AgentBrain",
  projects: [
    { project_id: "019fcd84-0000-7000-8000-000000000001", display_name: "demo" },
  ],
};

async function GET() {
  const mod = await import("./route");
  return mod.GET();
}

const ENV_KEYS = [
  "KV_REST_API_URL",
  "KV_REST_API_TOKEN",
  "BRAIN_EXECUTABLE",
  "BRAIN_HOME",
  "BRAIN_DASHBOARD_MODE",
] as const;

describe("snapshot route — stale-while-error", () => {
  const saved: Record<string, string | undefined> = {};

  beforeEach(() => {
    vi.resetModules();
    remote.get = vi.fn().mockResolvedValue(null);
    for (const k of ENV_KEYS) saved[k] = process.env[k];
    process.env.KV_REST_API_URL = "https://example.upstash.io";
    process.env.KV_REST_API_TOKEN = "token";
    delete process.env.BRAIN_EXECUTABLE;
    delete process.env.BRAIN_HOME;
    delete process.env.BRAIN_DASHBOARD_MODE;
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-12T12:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
    for (const k of ENV_KEYS) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  });

  it("serves a fresh payload on a successful read", async () => {
    remote.get = vi.fn().mockResolvedValue(PAYLOAD);
    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("X-Brain-Snapshot")).toBeNull();
    expect(await res.json()).toEqual(PAYLOAD);
  });

  it("serves the last good payload, marked stale, when a later read fails", async () => {
    remote.get = vi.fn().mockResolvedValue(PAYLOAD);
    await GET(); // prime lastGood at T0

    vi.setSystemTime(new Date("2026-08-12T12:00:30Z")); // 30s on: fresh TTL (25s) expired
    remote.get = vi.fn().mockRejectedValue(new Error("upstash 504 gateway timeout"));

    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("X-Brain-Snapshot")).toBe("stale");
    expect(await res.json()).toEqual(PAYLOAD);
  });

  it("returns 502 when the first ever read fails with no prior good data", async () => {
    remote.get = vi.fn().mockRejectedValue(new Error("upstash unreachable"));
    const res = await GET();
    expect(res.status).toBe(502);
    const body = (await res.json()) as { error: string };
    expect(body.error).toBe("brain-unreachable");
  });

  it("expires stale-while-error back to 502 past the grace window", async () => {
    remote.get = vi.fn().mockResolvedValue(PAYLOAD);
    await GET(); // prime lastGood at T0

    vi.setSystemTime(new Date("2026-08-12T12:06:00Z")); // 6 min on: beyond the 5 min grace
    remote.get = vi.fn().mockRejectedValue(new Error("upstash 504"));

    const res = await GET();
    expect(res.status).toBe(502);
  });

  it("serves the fast path from cache without re-reading Upstash within TTL", async () => {
    remote.get = vi.fn().mockResolvedValue(PAYLOAD);
    await GET();
    const fn = remote.get as ReturnType<typeof vi.fn>;
    expect(fn).toHaveBeenCalledTimes(1);

    const res = await GET(); // immediate, within the 25s TTL
    expect(fn).toHaveBeenCalledTimes(1);
    expect(res.status).toBe(200);
  });

  it("starts the freshness window when a slow snapshot finishes", async () => {
    remote.get = vi.fn().mockImplementation(async () => {
      vi.setSystemTime(new Date("2026-08-12T12:00:30Z"));
      return PAYLOAD;
    });

    await GET();
    const fn = remote.get as ReturnType<typeof vi.fn>;
    const res = await GET();

    expect(fn).toHaveBeenCalledTimes(1);
    expect(res.status).toBe(200);
  });

  it("honors an explicit local-mode override even when remote credentials exist", async () => {
    process.env.BRAIN_DASHBOARD_MODE = "local";
    process.env.BRAIN_EXECUTABLE = "C:/definitely-missing/brain.exe";
    process.env.BRAIN_HOME = "C:/definitely-missing/brain-home";
    remote.get = vi.fn().mockResolvedValue(PAYLOAD);

    const res = await GET();
    expect(res.status).toBe(502);
    expect(await res.json()).toMatchObject({ mode: "local" });
    expect(remote.get).not.toHaveBeenCalled();
  });
});
