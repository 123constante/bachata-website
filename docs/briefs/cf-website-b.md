# Brief: Cloudflare stage B: images, old tabs, purging both copies

Brief-version: 2
Branch: claude/cf-website-b
Lane: careful, Opus. Repo 123constante/bachata-website. One normal (not draft) PR into main.
Size: 15 files, 1500 lines
Design: no screen: none (server plumbing, no visible change, Vercel stays live)

## Start point
Branch from `origin/main` (stage A, #3526, is merged). Read `workers/app.ts`, `workers/gateway.ts`, `docs/handover/cf-website.md`. Never run `gh api`; read this brief with `git fetch origin brief/cf-website-b && git show FETCH_HEAD:docs/briefs/cf-website-b.md`.

## Goal
Close the three gaps that block moving traffic to the Worker. The switch is by Worker Routes on proxied hosts (first one event subdomain, then www); rollback is removing the route, so Vercel stays behind the Worker as the origin until it is cancelled. The ordinary (Vercel) build must behave exactly as today. No client code changes: image URLs stay the same.

## Build

### 1. `/_vercel/image` on the Worker
- Images binding `IMAGES` in `wrangler.jsonc`. Check the current Cloudflare docs before coding.
- Same URL (`?url=&w=&q=`). Read allowed `sizes`, `qualities`, `remotePatterns`, `formats`, `minimumCacheTTL` from `vercel.json` `images` (one source, as `workers/redirects.ts` does). Anything outside them = 400. Do not follow a redirect to a host outside the list.
- Never upscale. WebP when `Accept` allows it, else the source format. SVG refused. Animated GIF stays animated (or is passed through untouched).
- Copy the live response headers: check `curl -sD-` on a real `https://www.bachatacalendar.co.uk/_vercel/image?...` URL (take one from the home page HTML, or build it from `src/lib/imageCdn.ts`) and match Cache-Control, Vary, and the error statuses. Report what you saw.
- Cached in Workers Cache, including for signed-in visitors (handle before the auth-cookie bypass; the image response never varies by cookie). The `Accept` difference must not serve WebP to a client that does not accept it.
- **An image must never break**: if the transform fails (quota, binding error, unsupported input), answer with a 302 to the original allowed URL, `no-store`.

### 2. Old open tabs
A new Worker version only holds its own asset files, so a tab opened before a deploy (or before the switch) would 404 on its chunks.
- Script `scripts/cf-carry-assets.mjs`, run after a `CF_WORKERS=1` build and before `wrangler deploy` (the deploy workflow is a later job; do not add it). Each build publishes `cf-assets.json` (every file under `/assets/` with the time it was last part of a live build). The script reads that file from a `--from <origin>`, downloads files the new build lacks and that are younger than 7 days into `build/client/assets`, and writes the new manifest. A missing manifest (first run) is fine; any other download or parse failure exits non-zero. Only accept plain file names under `/assets/` (no path escape).
- Runtime var `CF_VERCEL_ORIGIN=1` (unset by default, set only at the switch): an `/assets/*` request the Worker's assets do not have is fetched from the origin with the original request (cookies kept, so Vercel's `__vdpl` pinning still works). A 404 stays 404, `no-store`, never cached, and never an HTML page with status 200.
- `app/routes/api.version.tsx`: on Workers `VERCEL_DEPLOYMENT_ID` is not a runtime env var. Return the id baked at build time (`import.meta.env.VITE_VERCEL_DEPLOYMENT_ID`) when the env var is absent, so `app/lib/staleTab.ts` keeps working.

### 3. Purge both copies
Until Vercel is cancelled, a content write must refresh both, or a rollback serves stale pages. The database webhook posts to one URL.
- With `CF_VERCEL_ORIGIN=1`, a `POST /api/revalidate` does the Workers purge AND forwards the same request (body and Authorization) to the origin with `fetch` on its own host (on a Worker Route that reaches Vercel; do it in the gateway, confirm in the docs it cannot loop back into the Worker).
- 200 only when both succeed. A bad secret stays 401 and is not forwarded. Either side failing = 502. A redirect from the origin counts as failure.
- Without the var (workers.dev test deploys) nothing is forwarded.

### 4. Tidy
`workers/gateway.ts` header comment names `workers/gateway.test.ts`; the tests are `tests/cfWorkersGateway.test.ts`. In `docs/handover/cf-website.md`, drop the `stripCardEmoji` wording and add a short stage B section, including the two switch-day settings (`CF_VERCEL_ORIGIN=1`, run `cf-carry-assets.mjs --from https://www.bachatacalendar.co.uk`).

## Files
workers/app.ts
workers/gateway.ts
workers/images.ts
wrangler.jsonc
app/routes/api.version.tsx
scripts/cf-carry-assets.mjs
knip.json
docs/handover/cf-website.md

Tests for the above may be added.

## What main lacks
- An image resize route on Workers -- grep: env.IMAGES
- Carrying old asset files into a new version -- grep: cf-carry-assets

## Do NOT touch
supabase/**, .github/**, vercel.json, middleware.ts, src/**, .env*, package.json versions, src/components/ui/dialog.tsx. Secrets, routes and the deploy workflow are later jobs.

## Done when
`CF_WORKERS=1` build passes and `npx wrangler deploy --dry-run` succeeds (report gzip size and asset file count); local workerd: `/_vercel/image` returns 200 for an allowed source and 400 for a disallowed host, width and quality; the carry script is proven against two local builds; ordinary build, `npm run lint` and `npm run test:unit` pass (run test:unit; if the sandbox stalls, say where). Tests cover every bold/never rule above. PR body has "## Verified on real data" (- Shapes surveyed: the image source hosts and file types actually stored / - Checks run: / - NOT verified:). No UI path changed. Last commit subject ends with the [worker-done ...] marker.
