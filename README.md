# Agent Brain Dashboard

[![Next.js](https://img.shields.io/badge/Next.js-16-black)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-149eca)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-v4-38bdf8)](https://tailwindcss.com/)
[![Lighthouse a11y](https://img.shields.io/badge/Lighthouse_a11y-100-success)](https://developer.chrome.com/docs/lighthouse/accessibility/scoring)

A real-time, dark-first monitoring dashboard for the **agent "secondary brain"** — a local
knowledge-base service that captures agent events and delivers cited orientations. This app
turns the brain's CLI into a single calm surface showing service health, storage, projects,
providers, and token-delivery baseline — including a **Task Scheduler survival indicator**
that flags when a Windows Update has removed the brain's scheduled tasks or quarantined its
binaries, with a copy-to-clipboard recovery command.

> Premium "calm data dashboard" aesthetic: OKLCH tokens, glassy shell, restrained motion,
> ~15 deliberate effects (skeletons, count-up, staggered reveals, route-progress), full
> light/dark, and reduced-motion support throughout.

---

## What it shows

Six panels, all driven by one JSON snapshot polled every 30 seconds:

1. **Status header** — overall brain health pill (Healthy / Service degraded / Capture blocked
   / Brain unreachable), last-updated timestamp, manual refresh.
2. **Service health** — the three Windows scheduled tasks (Service / Backup / Restore drill)
   with running/ready/missing state, binary presence chips, and a red recovery banner with
   the exact reinstall command when anything is missing.
3. **Storage** — brain-home and backup sizes, per-drive free-space bars, and a per-project
   ledger-size chart.
4. **Projects** — one card per registered project: health, persisted events, per-harness
   counts (Claude Code / Codex / Hermes), backlog/quarantine/gaps, provider badges, and the
   latest-event time.
5. **Token baseline** — today / 7-day / 30-day delivery totals, an events-by-harness stacked
   chart, and the max delivery against the 1,500-token budget.
6. **Coordination** — active leases / worktrees / path claims (empty state until wired).

---

## Architecture

The dashboard adds **no HTTP server to the brain**. It keeps the brain a lightweight CLI and
talks to it over a subprocess:

```
Browser (React Query, 30s poll)
        │  GET /api/snapshot
        ▼
Next.js API route  ──►  `brain dashboard --brain-home <BRAIN_HOME>`  ──►  JSON snapshot
   (30s server cache)        (read-only aggregator; <10s timeout, no shell)
```

The API route spawns the brain CLI, parses its JSON stdout, and caches it server-side for
30 s so polling is cheap. The client (React Query) refetches every 30 s and degrades
gracefully — if the brain is unreachable, the header shows a red **Brain unreachable** pill
and the panels render empty states instead of crashing.

> On Vercel the route instead reads the snapshot from Upstash Redis (the brain CLI can't run
> there). See **Remote deployment (Vercel)** below. The response shape is identical in both
> modes.

---

## Prerequisites

- **Node.js ≥ 20.9** and **pnpm** (developed on Node 24 / pnpm 11).
- A working **brain install** on the same machine — i.e. the compiled `brain.exe` CLI and a
  `BRAIN_HOME` directory with registered projects. This dashboard is a *viewer* for an
  existing brain; it does not install or run the brain itself.

> No brain install handy? The app will still run — every panel just shows its empty/loading
> state and the header reads "Brain unreachable" until `BRAIN_EXECUTABLE` resolves.

---

## Setup

```bash
git clone https://github.com/pmgwee/agent-brain-dashboard.git
cd agent-brain-dashboard
pnpm install
```

Create a `.env.local` (gitignored) pointing at your brain:

```dotenv
# Path to the compiled brain CLI. The API route runs:
#   <BRAIN_EXECUTABLE> dashboard --brain-home <BRAIN_HOME>
BRAIN_EXECUTABLE=C:\Users\you\AgentBrain\bin\brain.exe
BRAIN_HOME=C:\Users\you\AgentBrain
```

Run the dev server:

```bash
pnpm dev
# → http://localhost:3000
```

---

## Configuration

Only two environment variables, both read server-side from `.env.local`:

| Variable            | Required | Description                                                        |
| ------------------- | -------- | ------------------------------------------------------------------ |
| `BRAIN_EXECUTABLE`  | yes      | Absolute path to `brain.exe`. Spawned with `execFile` (no shell).  |
| `BRAIN_HOME`        | yes      | Absolute path to the brain home dir (holds `runtime/`, ledgers…).  |

If either is missing, `/api/snapshot` returns HTTP 500 (`not-configured`). If the spawn fails
or times out, it returns HTTP 502 (`brain-unreachable`) — both surface as the red header pill.

---

## Remote deployment (Vercel)

The dashboard is local-first, but it ships on Vercel too. Vercel's Linux servers
can't spawn your Windows `brain.exe` or read your local ledgers, so the deploy
reads the snapshot from **Upstash Redis** instead. A tiny pusher on the brain
host writes a fresh snapshot there every ~60s.

```
Brain host (Windows, Task Scheduler, 60s)
  `brain dashboard` ──► pnpm push:snapshot ──► Upstash Redis  (key: brain:snapshot)

Vercel
  Browser ──► GET /api/snapshot ──► reads brain:snapshot from Upstash ──► JSON
```

The `/api/snapshot` route picks its source by env at runtime:

| Env present | Mode | Source |
|---|---|---|
| `KV_REST_API_URL` + `KV_REST_API_TOKEN` (or `UPSTASH_REDIS_REST_*`) | remote | Upstash Redis (prod) |
| `BRAIN_EXECUTABLE` + `BRAIN_HOME` | local | spawn the brain CLI (dev) |
| neither | — | `500 not-configured` |

Remote takes precedence when present. **Local dev needs none of the Upstash
setup** — keep it in local mode and it spawns the CLI as before.

### One-time provisioning

```bash
npm i -g vercel                # if not installed
vercel link                    # link this repo to the Vercel project
vercel integration add upstash # provisions KV_REST_API_URL + KV_REST_API_TOKEN in the project
vercel env pull .env.local --yes  # pull those vars locally so the pusher can authenticate
```

Then keep the pusher running on the brain host. Windows Task Scheduler, every
60s, action:

```
node C:\path\to\agent-brain-dashboard\scripts\push-snapshot.mjs
```

(working dir = repo root, or set `BRAIN_*` + `UPSTASH_*` in the action's env).
Run it once manually with `pnpm push:snapshot` to confirm, then deploy with a
push to `main` or `vercel --prod`. Until the first push lands, the deploy reads
an empty key and the header shows the red **Brain unreachable** pill — expected.

---

## Data source & snapshot shape

The brain CLI emits one JSON document via `brain dashboard --brain-home <path>` (it prints
pretty JSON; there is no `--json` flag). The full shape is mirrored as TypeScript in
[`lib/snapshot-types.ts`](lib/snapshot-types.ts). Two things worth knowing:

- **`generated_at` / `latest_event_at` are numeric arrays**, not ISO strings — the Rust
  `time::OffsetDateTime` serializes as
  `[year, ordinalDay, hour, minute, second, nanosecond, …offset]`. [`parseBrainTime`](lib/brain.ts)
  converts them to `Date`.
- The snapshot carries `schema_version` (currently `1`); bump it if the contract changes so
  the client can detect drift.

---

## Tech stack

- **Next.js 16** (App Router, Turbopack) + **React 19**
- **Tailwind CSS v4** (CSS-first, `@theme inline`, `@custom-variant`) — OKLCH token system
- **framer-motion 12** (calm springs, reduced-motion-aware) · **recharts 3** (charts)
- **@tanstack/react-query** (server cache, 30 s polling) · **zustand** (route-progress, toasts)
- **next-themes** (default dark) · **lucide-react** · **Geist** font · **class-variance-authority**
- **TypeScript** strict, target ES2022

---

## Project structure

```
app/
  layout.tsx            # fonts + provider stack (Theme, React Query, MotionConfig, Toast)
  page.tsx              # dashboard page (composes the six panels)
  loading.tsx           # route skeleton mirroring the layout
  globals.css           # ALL tokens, effects, keyframes, reduced-motion guard
  api/snapshot/route.ts # brain subprocess bridge + 30s cache
lib/
  snapshot-types.ts     # DashboardSnapshot — mirrors the brain JSON
  brain.ts              # parseBrainTime + formatters + fetcher
  motion.ts             # spring / easing / reveal vocabulary
  hooks/use-dashboard.ts# React Query hook (30s stale + refetch)
components/
  ui/                   # primitives: Button, Card, Surface, Reveal, CountUp, Dialog, …
  layout/               # sidebar, sticky glass header, bottom nav, shell
features/
  dashboard/            # status header
  service-health/       # task-scheduler survival + recovery command
  storage/  projects/  token-baseline/  coordination/
```

---

## Scripts

| Command         | Description                                            |
| --------------- | ------------------------------------------------------ |
| `pnpm dev`      | Dev server (Turbopack) on `:3000`                      |
| `pnpm build`    | Production build (full type-check + static generation) |
| `pnpm start`    | Serve the production build                             |
| `pnpm lint`     | ESLint (Next + react-hooks)                            |

---

## Notes

- **Single-user, local-first.** There is no auth. Locally the dashboard spawns the brain CLI;
  on Vercel it reads a snapshot from Upstash Redis that a pusher on the brain host writes (see
  **Remote deployment**). The Upstash token is the only secret and stays in env, never the
  repo. The security headers in [`next.config.ts`](next.config.ts) make it safe on a LAN.
- **Windows-oriented.** The service-health panel reads Windows Task Scheduler state and the
  recovery command is PowerShell; the rest of the panels are cross-platform.
- **Lighthouse:** a11y **100**, Best Practices 100, SEO 100.

## License

None declared yet — add a `LICENSE` if you intend others to reuse this.
