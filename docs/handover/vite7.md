# Vite 5.4 to 7 (stage 1 of the Cloudflare move)

Brief: `brief/vite7`, `docs/briefs/vite7.md` (Brief-version 2). Ticket dt_6e63f5ea64c4.

## What changed
- `vite` `^7.3.8`. No other direct dependency changed. Lockfile: vite, esbuild, rollup, @types/estree.
  vitest 1.6 keeps its own nested Vite 5, so unit tests still run on Vite 5.
- `build.target` pinned to Vite 5's default (`es2020, edge88, firefox78, chrome87, safari14`); `cssTarget` follows it.
- `vite.chunks.ts`: preload helper, `getSupabase.ts`, `lazyWithRetry.ts`, `staleChunk.ts` pinned to `lib-event-rules`.
  Without this, Supabase (about 59 KB gz) joined the home page's first load.
- `.nvmrc` = 22. Every workflow already uses Node 22, so no workflow change. No `engines` field.

## Before and after (same placeholder build env as perf-budget.yml, gzip)

| Route | KB, files (Vite 5) | KB, files (Vite 7) |
|---|---|---|
| home | 224.3, 42 | 223.8, 42 |
| event | 429.6, 56 | 425.7, 55 |
| auth and /app/* | 317.0, 33 | 315.6, 33 |
| parties | 283.0, 47 | 281.6, 47 |
| classes | 287.3, 47 | 285.9, 47 |

"Files" is the bundle-budget count of first-load files. `check:first-load-requests` cannot measure either
build (no prerendered HTML).

| Chunk (gzip bytes) | Vite 5 | Vite 7 |
|---|---|---|
| vendor-react | 45901 | 46071 |
| vendor-supabase | 60173 | 60088 |
| vendor-motion | 46615 | 45869 |
| vendor-query | 14491 | 14494 |
| vendor-icons | 9499 | 9118 |
| vendor-ui | 35615 | 35702 |
| vendor-ui-modal | 8941 | 8879 |
| vendor-leaflet | 51723 | 51690 |
| vendor-maplibre | 298264 | 298155 |
| lib-event-rules | 63295 | 63031 |
| lib-account | 4569 | 4567 |
| lib-people | 1561 | 1558 |
| lib-org-ui | 8650 | 8100 |
| lib-phone | 6615 | 6615 |
| lib-search | 591 | 593 |
| supabase-client | 438 | 448 |
| all JS files (count) | 507 | 503 |

## Failing on main as well as here (local runs, not fixed)
- `check:bundle-budget`: routes over budget, and the `dancer-app.tsx` manifest entry is missing. Budgets not raised,
  so the brief's "perf-budgets checks must pass" is not met.
- `check:chunk-cycles` (lib-account and lib-event-rules) and `check:lazy-route-css` (24 new, 2 stale).
- `npm run lint`: the same 7 links fail.
- `tests/integrityCouldNotRun.test.ts`: 5 tests.
- e2e: 14 P3 walk tests, and ambassador-queue and dancer-app/photo smoke tests.

## Next steps
- Confirm the Vercel project's Node version is 22.x or newer (the Vercel API is not reachable from the worker).
- `claude/*` branches get no preview. Push the head to a `feat/` branch if one is wanted before merge.

## PR not opened
The task forbids `gh api`, the only way to open a PR from the worker. Open it at
https://github.com/123constante/bachata-website/pull/new/claude/vite7
with title "build: upgrade Vite 5.4 to 7, no visible change" and this body:

```
Stage 1 of the Cloudflare move: Vite 5.4 to 7. No screen changes. Details and before/after tables: `docs/handover/vite7.md`.

## Verified on real data
- Shapes surveyed: none needed, no data or screen change. One published recurring event used for the walk.
- Checks run: build, typecheck, tsc (0 errors), unit offline (41059 passed, 5 fail as on main), lint and e2e (failures match main, see handover), first-load sizes before and after, local production build at 390x844 on /, /parties, /event/sensualfridays and its subdomain.
- NOT verified: no Vercel preview (claude/* branch), Vercel Node version, old phones, images and map tiles (blocked in the sandbox), contract tests.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiALrdd6LyBXK41GuUs
```
