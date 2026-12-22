# Stage C: deploy workflow for the Worker (claude/cf-deploy)

Brief: `brief/cf-deploy:docs/briefs/cf-deploy.md` (v2). Ticket dt_5ac34e41c52f.
Runbook: `docs/ops/cloudflare-workers.md`.

## Status (stage C)
- Done: `.github/workflows/deploy-cloudflare.yml` (`Deploy Cloudflare`: main only,
  environment `trusted`, own concurrency group, push gated by `CF_DEPLOY_ENABLED`,
  manual always; pull from Vercel, `scripts/cf-deploy-env.mjs` split, `CF_WORKERS=1`
  build with a unique `VERCEL_DEPLOYMENT_ID` (switch-day item 3), carry script (item 2),
  `wrangler deploy --secrets-file`, `--var CF_VERCEL_ORIGIN:1` only from the variable
  (item 1), workers.dev smoke or purge + Prod Smoke). Switch-day item 5 holds:
  `global_fetch_strictly_public` is never set.
- `post-merge-prod-alarm.yml` listens for `Deploy Cloudflare`; without
  `CF_VERCEL_ORIGIN=1` a red opens a `cloudflare-deploy-red` issue only (no brake).
- `.github/automation/secrets-register.json` (guard-forced, outside the brief's file
  list): `CLOUDFLARE_DEPLOY_TOKEN` entry (`exists: false`, tier A) and
  `deploy-cloudflare.yml` added to the readers of `VERCEL_TOKEN`, `VERCEL_ORG_ID`,
  `VERCEL_PROJECT_ID`, `IO_HEALTH_SECRET`. The brief's GitHub fallback for
  `SUPABASE_SERVICE_ROLE_KEY` was dropped: no such GitHub secret is registered; the
  owner sets it once on the Worker if the pull is empty.
- `knip.json` unchanged: `scripts/*.mjs` and `tests/**` are already knip entries.
- Owner, before the first run: create `CLOUDFLARE_DEPLOY_TOKEN` (environment
  `trusted`) and variable `CLOUDFLARE_ACCOUNT_ID`; then a manual run (Actions >
  Deploy Cloudflare > Run workflow) for the workers.dev test deploy; check the
  "Watch at the first test deploy" items below and the Workers Cache question in
  the runbook; only then set `CF_DEPLOY_ENABLED=true`, add the Worker Route, set
  `CF_VERCEL_ORIGIN=1`.

# Stage B: images, old tabs, purging both copies (claude/cf-website-b)

Brief: `brief/cf-website-b:docs/briefs/cf-website-b.md` (v2). Ticket dt_9f9b1c3e45fd.

## Switch-day / deploy-job settings (all needed, nothing else changes)
1. Runtime var `CF_VERCEL_ORIGIN=1` on the Worker (unset everywhere else, and
   NEVER on a workers.dev test deploy: there is no origin behind it).
2. Before every `wrangler deploy`, after the `CF_WORKERS=1` build:
   `node scripts/cf-carry-assets.mjs --from https://www.bachatacalendar.co.uk`
   (exit 0 = ok; the first run finds no `cf-assets.json` and carries nothing,
   which is fine because `CF_VERCEL_ORIGIN=1` fetches the Vercel chunks).
3. The deploy job must set `VERCEL_DEPLOYMENT_ID` in the environment of the
   `CF_WORKERS=1` build, a value unique per deploy (e.g. `cf-${GITHUB_SHA}-${GITHUB_RUN_ID}`).
   `vite.config.ts` bakes it as `VITE_VERCEL_DEPLOYMENT_ID`; without it
   `/api/version` returns `""` and `app/lib/staleTab.ts` skips its check
   (`!opts.deploymentId` returns early), so old tabs are never told to reload.
4. Expect a byte change at the switch: live Vercel sends WebP even for
   `Accept: image/png` (with `vary: Accept`); the Worker sends the source format
   to a client whose Accept lacks `image/webp` (per the stage B brief). Every
   current browser accepts WebP, so this only touches old clients and bots.
5. Never set `global_fetch_strictly_public` on the Worker: it changes same-zone
   routing of the two origin fetches (Cloudflare fetch docs).

## What it does
- `/_vercel/image` (`workers/images.ts`, `env.IMAGES` in `wrangler.jsonc`): sizes,
  qualities, hosts, formats and TTL READ from `vercel.json` `images`; outside = 400.
  WebP only when Accept allows, else the source format; never upscales; SVG 400;
  GIF passed through untouched (stays animated). Redirects followed only to listed
  hosts (max 3). Handled before the auth-cookie bypass; the CachedApp request has
  no cookie/auth and the format is in its URL, so Workers Cache never serves WebP
  to a non-WebP client. Transform failure / no binding / upstream 5xx = 302 to the
  original, `no-store`; any 5xx (508 too many redirects) `no-store`.
  200 headers as live (review 3530-r1 curl, 2026-12-22): `Cache-Control: public,
  max-age=2678400, must-revalidate`, `Vary: Accept`, CSP `script-src 'none'; sandbox;`,
  nosniff, `content-disposition: inline; filename="<last path segment>"` (only
  `[A-Za-z0-9._-]` kept, others `_`, empty = `image`).
  400 / upstream 403 / 404 / 410: that upstream status (a 400 for host, width,
  quality), `text/plain; charset=utf-8`, `Cache-Control: public, max-age=14400,
  must-revalidate`, Workers Cache capped at the same 14400 s
  (`cloudflare-cdn-cache-control: max-age=14400`). The live status for a missing
  source was NOT re-read (host blocked here); Next's optimiser passes the upstream
  status, so 404. Check on day one:
  `curl -sD- -o/dev/null 'https://www.bachatacalendar.co.uk/_vercel/image?url=<enc missing file>&w=640&q=70'`.
- Old tabs: `scripts/cf-carry-assets.mjs` (manifest `cf-assets.json`, 7 days,
  plain names only). With `CF_VERCEL_ORIGIN=1` an `/assets/*` miss is fetched from
  the origin with the original request; anything but 200 non-HTML = 404 `no-store`
  (also without the var).
- `/api/version`: falls back to the build-time `VITE_VERCEL_DEPLOYMENT_ID`.
- Purge both: with `CF_VERCEL_ORIGIN=1`, POST `/api/revalidate` purges Workers Cache,
  then forwards the same POST to the origin (`fetch` on its own host, `redirect:
  manual`). Workers 4xx (bad secret 401, bad body 400) is returned and NOT
  forwarded; a throw in the Workers leg still forwards and answers 502; 200 only
  when both are 2xx; otherwise 502.
- Loop guard: both origin fetches (`assetMiss`, `revalidateBoth`) send
  `x-cf-hop: 1`; a request arriving with it is answered 508 `no-store` and never
  forwarded. Cookies and Authorization are kept on the forwarded request.

## Fix round r1 (brief `docs/briefs/cf-website-b-fix.md`, ticket dt_02bed24fb940)
- Review `docs/review/3530-r1.md` (branch `claude/review-3530-r1`). Finding 1 is
  false (`scripts/cf-carry-assets.mjs` writes `cf-assets.json` into the new build).
  Fixed: 2 (loop guard), 4 (Workers-leg throw), 5 (image headers); 3 and 6 are
  switch-day items 3 and 4 above. 7, 8: no code.
- Tests: `tests/cfWorkersStageBFix.test.ts` (16); 15 fail on head 296bf9a10, the
  one that passes there is the "302 / 5xx stay no-store" control.
- tsc run on 97d5273: 0 errors in branch files (code unchanged after it; the last commit is docs only).
- PR #3530 body: NOT updated by this worker (`gh api` barred, `gh pr` refused). Paste the
  "Stage B PR body" below into #3530; both PR-body checks exit 0 on it.
- Left / next: as in Status below (deploy workflow with switch-day items 1 to 5, test deploy).

## Status (stage B)
- Done: all four brief items; tests in `tests/cfWorkersStageB.test.ts` (70).
- tsc run on 5c2ce78: 0 errors in branch files (`-p .`, `tsconfig.app.json`, `tsconfig.node.json`).
- `/code-review` (one round, low): no important findings.
- PR NOT opened: this routine forbids `gh api` and porcelain `gh pr` is refused.
  Open it from `claude/cf-website-b` into `main` with the body below (both PR-body
  checks exit 0 on it).
- Left / next: the deploy workflow (build, `cf-carry-assets.mjs`, `wrangler deploy`),
  secrets, a workers.dev test deploy to check one image URL, then the Worker Route.

## Watch at the first test deploy
- Local `wrangler dev` of the full build sent a `fetch()` made INSIDE CachedApp back
  into CachedApp (seen in logs). A minimal two-entrypoint worker with the same
  cache config did not do this, so it looks like a local-dev artefact, but the
  stage A share-card cover fetch has the same shape. On a test deploy, check one
  `/_vercel/image` URL returns 200 image/webp (locally the looped fetch came back as a 400).
- Same-zone `fetch()` from a Worker on a Route: the Cloudflare fetch docs (quoted in
  review 3530-r1) say "Routes cannot be the target of a same-zone fetch() call" and
  also "Requests to proxied hostnames in the same zone can be subject to Cloudflare
  rules or loop back to the same Worker". The `x-cf-hop` guard turns any loop into a
  508. A 508 from `/assets/*` or a 502 whose `origin.status` is 508 from
  `/api/revalidate` on the test deploy means the fetch looped: stop before the switch.

## Stage B PR body (paste as-is)

````markdown
## Summary
Cloudflare stage B (brief `docs/briefs/cf-website-b.md` v2): closes the three gaps that block moving traffic to the Worker. The ordinary (Vercel) build behaves as today; no client code changes, image URLs unchanged. No UI path changed.

- `/_vercel/image` on the Worker (`workers/images.ts`, Images binding `IMAGES` in `wrangler.jsonc`). Sizes, qualities, hosts, formats and TTL read from `vercel.json` `images`; outside = 400. WebP only when Accept allows it, else the source format; never upscales; SVG refused; GIF passed through untouched. Redirects followed only to listed hosts. Handled before the auth-cookie bypass, cached in Workers Cache with a cookie-free key that carries the format. Any transform failure = 302 to the original, `no-store`.
- Old tabs: `scripts/cf-carry-assets.mjs` (manifest `cf-assets.json`, 7 days, plain names only) and, with `CF_VERCEL_ORIGIN=1`, `/assets/*` misses fetched from the origin with the original request; otherwise 404 `no-store`, never HTML 200.
- `/api/version` falls back to the build-time `VITE_VERCEL_DEPLOYMENT_ID` on Workers.
- Purge both: with `CF_VERCEL_ORIGIN=1`, POST `/api/revalidate` purges Workers Cache and forwards the same request to the origin. Bad secret = 401, not forwarded; 200 only when both succeed; else 502 (an origin redirect is a failure).
- Tidy: gateway header names `tests/cfWorkersGateway.test.ts`; handover drops the old helper name and adds a stage B section with the two switch-day settings.
- One file outside the brief's list: `scripts/prove-entry-point-dispatch.mjs` TARGETS gains the new script (the entry-point coverage guard requires it).
- Fix round r1 (review `docs/review/3530-r1.md`, brief `docs/briefs/cf-website-b-fix.md`): both origin fetches send `x-cf-hop: 1` and a request already carrying it is answered 508 `no-store`, never forwarded (Cloudflare fetch docs: "Routes cannot be the target of a same-zone fetch() call", and same-zone requests "can be subject to Cloudflare rules or loop back to the same Worker"; `global_fetch_strictly_public` stays unset). A throw in the Workers purge leg still forwards to the origin and answers 502. Image headers as live: CSP `script-src 'none'; sandbox;`, `content-disposition: inline; filename="<last path segment>"` (header-safe), 400 / upstream 403 / 404 / 410 `text/plain` with `Cache-Control: public, max-age=14400, must-revalidate` and Workers Cache capped at 14400 s; 302 fallback and 5xx stay `no-store`. Finding 1 is false (`scripts/cf-carry-assets.mjs` writes `cf-assets.json` into the build). Handover: the deploy job must set a unique `VERCEL_DEPLOYMENT_ID` at build time, and non-WebP clients get the source format after the switch (live sends WebP even for `Accept: image/png`).

Live `/_vercel/image` headers: 200 and 400 as curled in review 3530-r1 (2026-12-22); the missing-source status was not re-read (host blocked from this sandbox).

Preview: Vercel preview for branch `claude/cf-website-b` (URL not readable here: no Vercel token).

## Verified on real data
- Shapes surveyed: read-only counts over prod image columns (event covers/posters, occurrence covers, profile avatars/photos, venues, cities, vendors): hosts media.bachatacalendar.co.uk (webp 777, jpg 143, png 68, jpeg 2, avif 1), stsdtacfauprzrdebmzg.supabase.co (webp 94, jpg 8, png 1; not in remotePatterns, so the client never routes them through /_vercel/image), plus a few images.unsplash.com / example.com / bare-domain rows (not rewritten client-side). No GIF and no SVG stored. Tests cover each stored type plus GIF, SVG and an unencodable type.
- Checks run: `CF_WORKERS=1 react-router build` passes; `wrangler deploy --dry-run` succeeds (gzip 4157.45 KiB, total 15780.67 KiB, 1100 asset files, `env.IMAGES` bound); local workerd with the full build: `/_vercel/image` 400 for a disallowed host, width 641, quality 75 and SVG, `/assets/<missing>` 404 no-store, `/assets/<real>` 200 immutable, `/api/revalidate` bad secret 401; local workerd with the real local Images binding running `renderImage`: 200 image/webp 640x427 from a 1200x800 JPEG, 200 image/jpeg without WebP in Accept, a 200x100 PNG at w=1280 stays 200x100, an animated GIF stays 2 frames; carry script proven on two local builds (first run: no manifest, 0 carried, 1070 listed; second build: 11 files of the first carried, 1081 listed); ordinary `react-router build` passes; `tests/cfWorkersStageB.test.ts` (70) and `tests/cfWorkersGateway.test.ts` pass; `tsc --noEmit -p .`, `-p tsconfig.app.json`, `-p tsconfig.node.json`: 0 errors in branch files; check-knip PASS; check:mojibake clean; entry-point proof PASS; `npm run lint`: 7 links red (no-social-word, lint:architecture, rpc-typing, years-dancing-formatter x2, wallclock-brand, journey-grid), all 7 also red on unchanged main; `npm run test:unit` stalled at the 580 s limit after about 1021 files; of those, failures are the network contract files, `integrityCouldNotRun` (sandbox TypeScript-resolution cases), none in files this PR touches.
- Checks run (fix round r1, head after 296bf9a10): `tests/cfWorkersStageBFix.test.ts` (16) passes, and 15 of its 16 fail on 296bf9a10 (the 16th is the "302 / 5xx stay no-store" control); `tests/cfWorkersStageB.test.ts` (70) and `tests/cfWorkersGateway.test.ts` (96) pass; `CF_WORKERS=1 react-router build` passes; `wrangler deploy --dry-run` succeeds (gzip 4157.59 KiB, 1100 asset files, `env.IMAGES` bound); local workerd: `/_vercel/image` disallowed host = 400 `text/plain; charset=utf-8`, `Cache-Control: public, max-age=14400, must-revalidate`, `cloudflare-cdn-cache-control: max-age=14400`; `/assets/<missing>` with `x-cf-hop: 1` and `CF_VERCEL_ORIGIN=1` = 508 `no-store`; ordinary `react-router build` passes; `tsc --noEmit -p .`: 0 errors in branch files; check:mojibake clean; `npm run lint`: the same 7 links red as on main, none naming a branch file; `npm run test:unit` stalled at the 580 s limit again, failures seen only in network contract files, `integrityCouldNotRun` and `newNightFlyer.test.tsx` (not touched here); `/code-review` (one round, low): no findings.
- NOT verified: live status and headers for a missing image source and for 403 (host blocked here; Next's optimiser passes the upstream status, so 404 is assumed); whether live swaps the filename extension for a non-WebP source turned to WebP (only a .webp to .webp was seen); live `/_vercel/image` headers beyond the 200 and 400 in the review; a 200 image through the FULL local build, because local `wrangler dev` sent a fetch made inside CachedApp back into CachedApp (a minimal worker with the same cache config did not), so check one image URL on the first workers.dev test deploy; same-zone fetch reaching the origin on a Worker Route (Cloudflare docs blocked here, not re-read); no real Cloudflare deploy (no token); PR checks (this worker cannot open or read the PR).
## Phone QA
- Sizes checked: 390x844 not walked in a browser: the only .tsx changed is `app/routes/api.version.tsx`, a JSON resource route with no rendered UI.
- Walked: nothing on screen; the route's id fallback is covered by unit tests (runtime id wins, build-time id when absent, empty when neither).
- Not verified: no 390x844 browser walk of any page, on Vercel or on Workers; no page markup or CSS changed in this PR.
````

# Handover: Cloudflare stage A, Worker runtime (claude/cf-website)

Brief: `brief/cf-website:docs/briefs/cf-website.md` (v2). Ticket dt_bddcf6afaed8.

## Review fixes (brief `docs/briefs/cf-website-fix.md`, ticket dt_6938feb121c3)
- Merged `origin/main` (P520). Card text now uses main's `cardText`; the old
  emoji-strip helper and its test file are gone. Empty strings are checked after cleaning.
- `_headers` now also carries the vercel.json `/(.*)` security headers as `/*`.
- `knip.json` lists the Workers entries; three unused exports removed
  (one in `workers/gateway.ts`, outside the brief's file list). Baseline untouched.
- Local: check-knip exit 0; gateway + OG tests pass; tsc 0 errors in branch files.
- Not verified: PR #3526 checks and body (this routine cannot read or edit the PR);
  no CF_WORKERS=1 build or real deploy re-run for the `_headers` change.

## Done
- Ported from `claude/cf-og` by file: `workers/app.ts` (Gateway + CachedApp),
  `workers/redirects.ts`, `workers/sharp-shim.ts`, `wrangler.jsonc`, CF_WORKERS
  parts of `vite.config.ts` / `react-router.config.ts`, the Web Streams path in
  `app/entry.server.tsx`, the Workers purge in `app/routes/api.revalidate.tsx`,
  `redirect: "manual"` in `app/lib/ogCardRender.ts` / `app/routes/advertising-stop.tsx`.
- Pure gateway logic split into `workers/gateway.ts` (one file more than the
  brief's list) so vitest can load it without `cloudflare:workers`.
- Spike-only bits removed: `X-Spike-*`, `Server-Timing`, SPIKE comments added by
  the spike, `workers/spike-*.mjs`, reports, `.npmrc`. Pre-existing SPIKE comments
  on main (routes.ts, catchall, event.tsx, react-router.config line 4) untouched.
- `?__host=` honoured only when runtime var `CF_HOST_OVERRIDE` is `1`.
- `wrangler.jsonc`: name `bachata-website`, top-level `cache.enabled: true`,
  `exports.default` cache off, `exports.CachedApp` cache on, `workers_dev: true`, no routes.
- Purge: missing cache, `success: false` (incl. rate limit) or a throw -> 502.
- Share cards (both builds): emoji removed before drawing (now main's `cardText`).
- Fixed a spike bug: the named `renderToReadableStream` import broke the
  ORDINARY (Vercel) build at prerender; now a namespace import.
- `tests/ogCoverFetchRetry.test.ts` stub updated for redirect manual.

## Dependencies
No `.npmrc`; no peer conflicts on main's Vite 7. Added: `@jsquash/{jpeg,png,resize,webp}`,
`omggif` (deps), `@cloudflare/vite-plugin`, `wrangler`, `@resvg/resvg-wasm`,
`path-to-regexp@6.1.0` (devDeps; 6.1.0 was already in the lock via @vercel/node).
Lockfile diff is additions only (~2.9k lines, 0 changed/removed entries). npm
wanted to bump 5 shared transitives (ws 8.23.0, hasown 2.0.2, tinyglobby 0.2.15,
its picomatch 4.0.3, @jridgewell/sourcemap-codec 1.5.5); they stay at main's
versions at top level and the newer copies are nested under the new packages only.

## Still needed on Workers (later jobs)
- ~~`/_vercel/image` URLs~~: done in stage B (below).
- `VERCEL_*` env reads (`VERCEL_DEPLOYMENT_ID`, `VERCEL_SKEW_PROTECTION_ENABLED`,
  `VERCEL_ENV` etc.): unset on Workers, so skew pinning is off there.
- Skew cookie: needs a Workers versions equivalent.
- `@vercel/functions` waitUntil / Cloudflare zone purge in api.revalidate: the
  Workers path returns before them.
- Deploy workflows, secrets (`SUPABASE_URL`, `SUPABASE_ANON_KEY`,
  `REVALIDATE_SECRET`), VITE_* at build, routes at the switch.

## Not verified
- No real deploy from this branch (no Cloudflare token here); local workerd could
  not reach Supabase (sandbox DNS), so pages needing data 500 locally and the card
  checked was the offline fallback card.
- `workers/*.ts` are in no tsc project (as on the spike); an ad-hoc check showed a
  DOM vs workers-types `Request` mismatch at the middleware call and one unused
  `@ts-expect-error` in sharp-shim. Not build errors.
- PR not opened: the routine forbids `gh api` and porcelain `gh pr` is refused.
  The body is below, ready to paste.

## PR body (paste as-is; both PR-body checks exit 0 on it)

````markdown
## Summary
Cloudflare stage A (brief `docs/briefs/cf-website.md` v2): `CF_WORKERS=1` builds a production-quality Cloudflare Workers version of the public site. The ordinary (Vercel) build is unchanged in behaviour. No visible change, no UI path changed.

- Ported from `claude/cf-og` by file (not merged): `workers/app.ts` (Gateway + `CachedApp`), `workers/redirects.ts`, `workers/sharp-shim.ts`, `wrangler.jsonc`, CF_WORKERS parts of `vite.config.ts` / `react-router.config.ts`, Web Streams render in `app/entry.server.tsx`, Workers purge in `app/routes/api.revalidate.tsx`, `redirect: "manual"` in `ogCardRender.ts` / `advertising-stop.tsx`.
- Pure gateway helpers in a new `workers/gateway.ts` so vitest can test them.
- Spike-only bits removed (`X-Spike-*`, Server-Timing, spike scripts/reports, `.npmrc`).
- `?__host=` only when runtime var `CF_HOST_OVERRIDE=1`.
- Purge: missing cache / `success:false` (rate limit) / throw = 502.
- Share cards (both builds): emoji stripped before drawing; accents, other scripts, digits kept.
- Fixes a spike bug: a named `renderToReadableStream` import broke the Vercel build's prerender step.
- Dependencies: no `.npmrc`, no peer conflict. Lockfile is additions only (0 existing entries changed). New: `@jsquash/*`, `omggif`, `@cloudflare/vite-plugin`, `wrangler`, `@resvg/resvg-wasm`, `path-to-regexp@6.1.0` (already in the lock).

Still needed on Workers (later jobs, unchanged here): `/_vercel/image` URLs; `VERCEL_*` env reads (skew pinning off on Workers); skew cookie; `@vercel/functions` waitUntil and the zone purge; deploy workflows, secrets, routes.

Preview: Vercel preview for branch `claude/cf-website` (URL not readable from this worker: no Vercel token).

## Verified on real data
- Shapes surveyed: read-only count on prod `event_series_p5` names (801): 1 with emoji, 1 with accents, 0 non-Latin, 0 flags, 0 with (c)/(R)/TM. The emoji test covers each shape plus ZWJ, skin tone, keycap and tag flags.
- Checks run: `CF_WORKERS=1 react-router build` passes; `wrangler deploy --dry-run` succeeds (gzip 4154.11 KiB, total 15769 KiB); local workerd: `/terms` 200 text/html with CSP meta, `/london-gb/dancers?utm=1` 308 to `/dancers?utm=1`, `/api/og/card?id=<uuid>` 200 image/jpeg 1200x630, `/assets/*` immutable; ordinary `react-router build` passes; `tsc -p tsconfig.app.json` and `tsc -p tsconfig.node.json` show 0 errors in branch files beyond the usual missing `+types` typegen; new vitest files pass; `check:mojibake` clean; `npm run lint`: 7 links red, all naming files this PR does not touch (lint not re-run on main); unit suite (`vitest run`, run twice): it stalls in this sandbox after about 1055 of about 1600 files, in `src/pages/__tests__/AuthSignupRoleIntent.test.tsx` (not touched here), so it never finished; of the files that reported, the only failures are 5 network contract files that fail the same way on unchanged main.
- NOT verified: no real Cloudflare deploy from this branch (no token); local workerd could not reach Supabase (sandbox DNS), so data pages 500 there and the card checked was the offline fallback card; `workers/*.ts` are in no tsc project.
## Phone QA
- Sizes checked: 390x844 (Playwright Chromium, local workerd serving the CF_WORKERS=1 build).
- Walked: /terms and /privacy load 200, render the header, breadcrumbs and h1, no horizontal overflow (scrollWidth 390), 0 page errors after hydration. The Vercel path's rendering code is unchanged apart from the namespace import of react-dom/server.
- Not verified: data-backed pages (event, city, teachers) at 390x844 on Workers, because local workerd cannot reach Supabase from this sandbox; the Vercel preview was not walked (no Vercel token here).
````
