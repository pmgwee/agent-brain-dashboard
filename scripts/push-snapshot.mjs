#!/usr/bin/env node
/**
 * Push-snapshot — bridges the local brain into Upstash Redis so the
 * Vercel-deployed dashboard can read it remotely.
 *
 *   brain CLI (local)  ──►  this script  ──►  Upstash Redis  ──►  /api/snapshot (Vercel)
 *
 * Run this on the brain host machine, on a timer (Windows Task Scheduler ~60s).
 * It only uses the *existing* `brain dashboard` CLI — no Rust changes. Reads
 * env from `.env.local` (so it shares creds with `next dev`) falling back to the
 * real environment.
 *
 * Required env:
 *   BRAIN_EXECUTABLE          absolute path to brain.exe
 *   BRAIN_HOME                absolute path to the brain home dir
 *   UPSTASH_REDIS_REST_URL    provisioned by `vercel integration add upstash`
 *   UPSTASH_REDIS_REST_TOKEN  provisioned by `vercel integration add upstash`
 */

import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Redis } from "@upstash/redis";

const execFileAsync = promisify(execFile);

// Measured: `brain dashboard` sizes BRAIN_HOME and the backup root by walking them, so this
// ceiling rises with the corpus rather than staying still. Observed 2026-08-17: at ~430k walked
// files the run crossed 45 s and every push after 08:02 timed out silently — Redis kept serving
// the 08:02 snapshot while the root grew 2.26 GiB/hour, the third freeze of this exact shape
// (10 s, then 45 s, now this). Four minutes holds the worst case the retention cap can produce
// (~66 clean snapshots ≈ 600k files ≈ 90 s) with headroom; the durable fix is summing the
// per-snapshot inventories instead of walking the tree at all.
const SPAWN_TIMEOUT_MS = 240_000;
const SPAWN_MAX_BUFFER = 16 * 1024 * 1024;
const SNAPSHOT_KEY = "brain:snapshot";
const PUSHED_AT_KEY = "brain:snapshot:pushed_at";

/** Minimal .env.local loader (KEY=VALUE, # comments, optional quotes). No interpolation. */
function loadDotenvLocal() {
  const path = join(process.cwd(), ".env.local");
  if (!existsSync(path)) return;
  const text = readFileSync(path, "utf8");
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq < 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    // Don't override real env (e.g. CI secrets); only fill gaps.
    if (!(key in process.env)) process.env[key] = val;
  }
}

loadDotenvLocal();

const exe = process.env.BRAIN_EXECUTABLE;
const home = process.env.BRAIN_HOME;
// Accept either naming: Vercel's Upstash integration provisions KV_REST_API_*,
// a directly-created Upstash DB uses UPSTASH_REDIS_REST_*.
const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const token =
  process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

function fail(message) {
  console.error(`[push-snapshot] ${message}`);
  process.exit(1);
}

if (!exe || !home) {
  fail("BRAIN_EXECUTABLE and BRAIN_HOME must be set (in .env.local or env).");
}
if (!url || !token) {
  fail(
    "No Upstash Redis creds found. Set KV_REST_API_URL + KV_REST_API_TOKEN " +
      "(Vercel provisioned) or UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN. " +
      "Run `vercel env pull .env.local --yes` after `vercel integration add upstash`.",
  );
}

const redis = new Redis({ url, token });

try {
  const { stdout } = await execFileAsync(exe, ["dashboard", "--brain-home", home], {
    timeout: SPAWN_TIMEOUT_MS,
    maxBuffer: SPAWN_MAX_BUFFER,
    windowsHide: true,
  });

  // Parse to validate (so a malformed run can't poison the dashboard) AND so the
  // Upstash client serializes it as JSON — it round-trips back to an object on
  // read, avoiding any double-encoding. Two keys: the snapshot itself, and a
  // wall-clock pushed_at for staleness checks.
  const snapshot = JSON.parse(stdout);
  await redis.set(SNAPSHOT_KEY, snapshot);
  await redis.set(PUSHED_AT_KEY, String(Date.now()));

  console.log(`[push-snapshot] ok — ${stdout.length} bytes stored at ${SNAPSHOT_KEY}`);
} catch (err) {
  const detail = err && err.message ? err.message : String(err);
  fail(`failed: ${detail}`);
}
