# Yanyun Guild Tool — Monorepo

Squad signup and guild management for *Where Winds Meet* (global server):
guilds （百业） create squads ("cars") for activities, talent runs, races and
tower climbs; members sign up and get departure reminders
over Discord webhooks and mobile push.

Production: <https://yanyun.app> · OG images: <https://og.yanyun.app>

## Current features

- **Squads**: one-click signup (default sect from signup history),
  proxy signup as its own entry, weekly recurring cars with opt-in
  auto-signup, same-week duplicate confirmation, closed cars hidden
  from lists. Departure time is the most prominent element and is
  shown in the viewer's local time with no timezone labels.
- **Discord integration (no bot)**: OAuth login, per-guild channel
  webhook reminders, display names resolved live from the member's
  Discord server nickname. Seat changes are restricted server-side to
  the car leader, the seat owner, and whoever proxy-signed them up
  (plus the platform super-admin).
- **Guild surfaces**: Astryx-based modern web UI (light warm-gray /
  dark / system), mobile UI unified with web (same tokens, card and
  detail structure), boss dex （图鉴） with mechanism cheat-sheets and
  talents, gear library and graduation-rate calculator, recruiting,
  allies, insights, message board, damage board, and AI review.
- **Agent access**: OAuth 2.1 authorization server; the resource is
  `POST /graphql` behind a scope gate (`read signup proxy create`).
  The old MCP endpoint is gone (`/mcp` returns 410); agents use the
  `yanyun` CLI in `packages/cli` (not published to npm) — see
  `/llms.txt` for the access contract.
- **Mobile version floor**: old clients are force-updated, not
  shimmed. The server rewrites stale-document GraphQL validation
  errors to a single `UPDATE_REQUIRED` error and enforces a minimum
  blocks version.
- **Premium**: tiered features are built but the paygate is OFF;
  ungranted guilds see zero footprint while it stays off. Stripe
  checkout/webhook are wired; portal and tier selection are not yet
  built, so do not open the gate before those land.
- **Overlay/companion** lives in the private
  `marcusyang-meta/yanyun-overlay-runtime` repository (capture and
  decode code must never land in this public repo); users download
  portable builds from the public release-only
  `marcusyang-meta/yanyun-releases` repository. Capture uses the
  system pktmon (no Npcap install, no bundled tshark), release
  versions are stamped automatically by CI, and builds are unsigned
  pre-releases — see that repo's README for install details.

This repository is a single pnpm-workspaces monorepo (one lockfile) holding
four deployables and four shared packages. It was assembled on 2026-10-25
from five previously separate trees.

```
yanyun/
├─ yanyun-signup/     Backend: Hono + GraphQL Yoga on Cloudflare Workers,
│                     D1 via a Drizzle data layer, a GuildHub Durable
│                     Object (Hibernation WebSockets) for realtime updates
│                     and departure reminders, plus the platform admin
│                     surface (GraphQL + a settings dialog page).
├─ yanyun-web/        Web: Vite + React + Relay + Astryx. Build output
│                     is synced into yanyun-signup/public and served
│                     by the backend.
├─ yanyun-mobile/     Mobile: Expo SDK 58 + React Native + Relay,
│                     server-driven Bloks-lite screens, distributed
│                     with EAS Update (preview channel).
├─ yanyun-og/         OG share-image Worker (satori/resvg rendering).
├─ yanyun-overlay/    Research-only telemetry fixture. The shipping
│                     overlay/companion lives in the private
│                     yanyun-overlay-runtime repo, not here.
└─ packages/
   ├─ blocks-core/    @yanyun/blocks-core — platform-neutral core of the
   │                  server-driven block UI (Block/Action types, tree
   │                  walker, action dispatch). No React Native / DOM
   │                  imports; hosts inject platform leaves.
   ├─ theme/          @yanyun/theme — design tokens, single source
   │                  (modern theme shared by web and mobile).
   ├─ cli/            `yanyun` CLI for agents (zero-dependency Node,
   │                  not published to npm; install from the repo).
   └─ schema/         @yanyun/schema — canonical GraphQL SDL. All copies
                      in the apps are generated from this package, never
                      edited as the source.
```

## Getting started

Node 24 (see `.nvmrc`). The package manager is pnpm, pinned with Corepack
via the `packageManager` field in the root `package.json` — run
`corepack enable pnpm` once per machine so `pnpm` resolves to the pinned
version everywhere (local shells and CI alike). Install once, at the
root only — there is a single root lockfile (`pnpm-lock.yaml`); do not
run `pnpm install` inside subprojects.

```bash
corepack enable pnpm   # once per machine; pnpm is pinned by Corepack
pnpm install           # root only
pnpm run build:web     # web build (sync-schema → relay → tsc → vite)
pnpm run sync-public   # copy the web build into yanyun-signup/public
pnpm run mobile:typecheck
pnpm run relay         # Relay multi-project codegen — root only, see below
```

The root `.npmrc` sets `node-linker=hoisted` (an npm-style flat
`node_modules` layout — Metro/Expo cannot resolve pnpm's default
isolated layout), `link-workspace-packages=true` (the `"*"` specs on
the `@yanyun/*` packages link to the local workspace packages, as npm
workspaces did), and `auto-install-peers=false` (peer dependencies are
not auto-installed — the pnpm equivalent of the `legacy-peer-deps`
behavior the repo used under npm; peers resolve through the hoisted
layout instead).

Relay codegen is a multi-project setup in the root `relay.config.json`
(`mobile` on top of a `blocks` base). Always run it from the root
(`pnpm run relay`); the `relay` script inside subprojects only forwards
to the root config.

`yanyun-mobile/metro.config.js` follows Expo's official monorepo guide
with explicit `watchFolders` and `nodeModulesPaths`.

Shared packages hold contracts, tokens and logic only. Game data and UI
copy are served by the backend; nothing game-specific is hardcoded in a
frontend package.

## Architecture rules

These are load-bearing conventions, not style preferences:

- **Data layer only.** All persistence goes through Drizzle entities and
  repository modules. Business code never writes raw SQL and never knows
  table shapes. Schema drift is converged in code (PRAGMA-checked lazy
  DDL `ensure*` functions in the repositories); the `migrate-*.sql` files
  are bootstrap/disaster-recovery material and are not consumed by the
  production Worker.
- **GraphQL for new APIs.** The REST surface was shut down; everything
  new is GraphQL.
- **Copy comes from the backend.** All UI text is served through GraphQL
  and translated with fbtee (source strings live per domain under
  `src/domains/<domain>/i18n/`; locales: zh-CN source, zh-TW, en, es,
  fr). Frontends contain no hardcoded UI copy and no hardcoded game data.
- **Permissions are response types.** The backend never ships permission
  flags (`canManage`, `isMember`, …). What a viewer may see or do is
  expressed by which GraphQL type/fields resolve for them (for example
  `GuildAdmin` vs `GuildAdminLocked`).
- **Web structure.** Route entrypoints with preloaded Relay queries;
  component-level `network-only` fetch policies are not used.
- **Realtime** is a per-guild Durable Object (`GuildHub`): raw WebSocket
  ping + GraphQL refetch, not GraphQL subscriptions.

## Release process

All changes land through pull requests. There is no other path to
production:

1. **PR verification** (`pr-backend.yml`, `web-check.yml`, `pr-og.yml`)
   runs on the pull request: static gates (tsc, fbtee codegen check, an
   `any` budget), the full backend harness suite, real-D1 repository
   verification, a preview deploy of the exact PR tree, HTTP/GraphQL
   probes, and a real-Chromium render smoke.
2. **Merge** with rebase-merge (no squash, no direct pushes — a direct
   push to `master` triggers nothing).
3. **Auto-promote** (`backend-deploy.yml`, `og-deploy.yml`,
   `mobile-update.yml`) runs only for a merged PR: it downloads the
   artifact the PR run verified (it never rebuilds), refuses to deploy
   unless the merged tree is identical to the verified tree
   (fail-closed), applies any pending database migrations (see below),
   deploys, runs production probes, and rolls back automatically if a
   probe fails. There is no manual promote entry point, including for
   emergencies — an urgent fix is a fast PR.

### Database migrations

D1 schema changes are governed by the wrangler migration chain in
`yanyun-signup/migrations/` — the only source of schema truth. Runtime
code contains no DDL; the Drizzle entities in `src/domains/*/schema.ts`
describe the shape, and the PR gate's drift check
(`scripts/ci/check-schema-drift.mjs`) fails if a fresh database
bootstrapped from the chain differs from the entities in any table,
column, index, or foreign key.

- **A merged migration file is immutable.** Never edit, rename, or
  delete one; a schema change is always a new migration file in the
  same PR as the code and entity changes that need it.
- **Migrations run post-merge only.** `backend-deploy` runs
  `wrangler d1 migrations apply yanyun-signup --remote` from the
  merged tree before deploying; a failed apply blocks the promote
  (fail-closed). PR verification never applies migrations to the
  shared database — the preview binds the same D1 as production, so
  PRs validate schema only against throwaway local databases.
- **Expand/contract.** Code auto-rolls back on a failed probe; schema
  does not roll back. Every migration must therefore stay compatible
  with the previous code version: add columns/tables first, ship the
  code that uses them, and remove things only in a later migration
  once no live code version reads them.

Preview facts: all PRs share one preview deployment,
<https://release-yanyun.tbdlab.workers.dev>, and `pr-backend` runs are
serialized through a concurrency group. The preview shares its D1
database with production (same `database_id`), so preview acceptance is
anonymous and read-only. The `demo` tenant is visible only from the
preview host and local development hosts.

The only production changes made outside CI are secret-class settings
(`wrangler secret`), handled manually over a secure channel. Never deploy
to production from a local machine (`wrangler deploy`, `wrangler
triggers`, `wrangler versions *`): if CI is broken, fix CI.

GitHub Secrets in use: `EXPO_TOKEN`, `CLOUDFLARE_API_TOKEN`,
`CLOUDFLARE_ACCOUNT_ID`.

## Secrets

- Never commit: `.dev.vars` and its variants, `credentials.json`,
  keystores / `*.p8` / `*.p12` / `*.pem`, `.eas-run/`. The root
  `.gitignore` covers these; still check `git status` before
  committing. (The one exception is `yanyun-signup/.dev.vars.example`:
  it is committed on purpose and carries key names only, no values.)
- Webhook URLs and tokens live only in server configuration (wrangler
  secrets, D1 settings), GitHub Secrets, or local shell config. Never in
  source, docs, or chat transcripts.

### Local development secrets

Local development never uses production secret values. Copy
`yanyun-signup/.dev.vars.example` to `yanyun-signup/.dev.vars` and
fill it in — the example lists every string key the backend Worker's
`Env` interface declares (`yanyun-signup/src/domains/platform/
context.ts`), each marked with its source. Bindings (D1, Durable
Objects, R2, assets) need no local values; `wrangler dev` emulates
them. Three tiers:

1. **Self-chosen local values.** Most keys need no real value.
   `SESSION_SECRET` only signs local session cookies: the local key
   and the production key are two independent keys, and neither
   accepts cookies signed by the other, so generate any random string
   — it has nothing to do with production. The platform admin
   surface has no password: locally, name your Discord user ID in
   `PLATFORM_ADMIN_DISCORD_IDS` (see yanyun-signup/docs/PLATFORM_ADMIN.md)
   and the gating-layer admin gate opens the surface for your session.
2. **Dev/test-only credentials for external services.** When local
   work must talk to a real external service, use credentials minted
   for development — a separate Discord test application (below),
   Stripe test-mode keys — and share them through a password manager.
   Never in git, never as plaintext in chat.
3. **Production bindings only via `wrangler dev --remote`.** If a
   debugging session truly needs the real bindings, run the Worker
   remotely: values are injected in the cloud and never reach the
   local machine. Worker secrets are write-only and cannot be read
   back anywhere, so there is nothing to pull down to a laptop.

A Discord test application is a separate application in the Discord
developer portal, distinct from the production one. Create it, add
`http://127.0.0.1:8787/auth/discord/callback` as an OAuth2 redirect,
put its client id/secret into `.dev.vars`, and — for guild scenarios —
invite its bot into a throwaway test server and bind a test guild
there. Local work does not need it by default: the harnesses mint
sessions directly with the local `SESSION_SECRET` instead of running
real Discord OAuth.

## Agent onboarding

How an AI agent (or a new engineer) starts working in this repo:

1. **Read first.** This README, then `AGENTS.md` in the workspace root —
   it is the operating manual (commit/PR formats, the data-layer law,
   Cloudflare notes) and it wins over assumptions.
2. **Set up.** Node 24, `corepack enable pnpm` once, then `pnpm install`
   at the repo root. The main checkout
   may be parked on a stale branch — never work in it. Create a fresh
   worktree per task off `origin/master`:

   ```bash
   git worktree add ~/workspace/<task-worktree> -b feat/<task> origin/master
   ```

3. **Work in checkpoints.** Commit and push after each layer (backend,
   web, mobile) instead of one giant commit at the end — pushed commits
   survive environment restarts; uncommitted work does not.
4. **Commits.** English only. Title: `[WWM][Area] Imperative summary`
   (Area ∈ Backend, Web, Mobile, OG, CI, Repo), target ≤ 72 chars. In a
   stacked diff each commit also carries `[x/n]` where **n is the
   literal letter n**, not the total — `[1/n]`, `[2/n]`, …, `[16/n]`; it
   is never renumbered. Body: a `Summary:` section (what and why) and a
   `Test Plan:` section (how it was verified — concrete evidence, not
   "tests pass").
5. **Verify locally, lean.** Run the affected harness suites plus
   typecheck/build for the ends you touched; the full suite runs in CI
   on the PR tree. Two rules that exist because they were learned the
   hard way:
   - Write paths must be verified against **real D1** (local
     `wrangler dev` D1 or the CI verifier). The in-memory fake DB cannot
     catch SQL dialect errors.
   - Visual/component changes must be verified by **rendering the real
     component** (a local rig plus headless Chromium), never by curl
     alone — a build can succeed while the page crashes or mislays out
     in a browser.
6. **Local acceptance rigs.** The established pattern is a fixture guild
   plus locally minted session JWTs against `wrangler dev` (backend +
   local D1), driven by HTTP probes and CDP scripts. Production sessions
   cannot be forged — the signing secret exists only in Cloudflare — so
   never attempt production acceptance with a real account; use rigs or
   the CI preview.
7. **Open the PR** with `Summary` / `Test Plan` sections (template in
   `.github/pull_request_template.md`). Expect the shared preview to
   serialize your run behind other PRs; if your run is superseded,
   rerun it. One known preview false-red remains — retry before
   changing product code for it: a cold-start blank `/demo` render.
   The other historical false-red, GraphQL schema activation lagging
   several minutes behind a preview deploy (a new field briefly
   reports `Cannot query field`, then heals), is now absorbed by the
   preview job itself: before the probes and render smoke run, a
   bounded schema-readiness wait polls the preview until it serves
   the PR's schema delta (fields added vs the PR base) — first from
   Node directly, then again from inside Chromium, because the lag
   turned out to be per-channel (PR #41's rerun: the direct channel
   healed in ~42s while browser-issued requests stayed pinned to the
   old schema for 90+ seconds) and the smoke lives in the browser
   channel. Each browser poll launches a fresh Chromium process: the
   affinity unit is the process's connection pool, so a reused
   readiness browser can pass while the smoke's fresh process still
   draws the old schema (exactly what #41's next rerun showed). One
   shared budget covers both polls, and the wait fails
   loudly if the delta never propagates — so a `Cannot query field`
   red in the smoke is now a real signal again, not the lag.
8. **Merge and prove it.** Rebase onto the latest `master` immediately
   before merging, wait for full green on that exact tree, then
   `gh pr merge --rebase`. If the post-merge deploy is fail-closed
   rejected because master moved, land a small carry PR with the same
   verified tree. After the promote, verify production yourself —
   deployment version at 100%, home page 200, the probes for your
   change. A green deploy log alone is not proof.
9. **Hard don'ts.** No direct pushes to `master`. No local deploys to
   production. No raw SQL outside the data layer. No secrets in code,
   commits, or chat. No fabricated production sessions, test messages,
   or other production writes for verification purposes.
