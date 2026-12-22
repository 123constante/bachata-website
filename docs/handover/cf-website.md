# Stage B: images, old tabs, purging both copies (claude/cf-website-b)

Brief: `brief/cf-website-b:docs/briefs/cf-website-b.md` (v2). Ticket dt_9f9b1c3e45fd.

## Switch-day settings (both needed, nothing else changes)
1. Runtime var `CF_VERCEL_ORIGIN=1` on the Worker (unset everywhere else, and
   NEVER on a workers.dev test deploy: there is no origin behind it).
2. Before every `wrangler deploy`, after the `CF_WORKERS=1` build:
   `node scripts/cf-carry-assets.mjs --from https://www.bachatacalendar.co.uk`
   (exit 0 = ok; the first run finds no `cf-assets.json` and carries nothing,
   which is fine because `CF_VERCEL_ORIGIN=1` fetches the Vercel chunks).

## What it does
- `/_vercel/image` (`workers/images.ts`, `env.IMAGES` in `wrangler.jsonc`): sizes,
  qualities, hosts, formats and TTL READ from `vercel.json` `images`; outside = 400.
  WebP only when Accept allows, else the source format; never upscales; SVG 400;
  GIF passed through untouched (stays animated). Redirects followed only to listed
  hosts (max 3). Handled before the auth-cookie bypass; the CachedApp request has
  no cookie/auth and the format is in its URL, so Workers Cache never serves WebP
  to a non-WebP client. Transform failure / no binding / upstream 5xx = 302 to the
  original, `no-store`. Upstream 404/410 = 404, 403 = 403, `no-store`.
  Headers: `Cache-Control: public, max-age=2678400, must-revalidate`, `Vary: Accept`,
  CSP `script-src 'none'; frame-src 'none'; sandbox;`, nosniff. These follow
  Vercel/Next's optimiser conventions: the live headers could NOT be read
  (www.bachatacalendar.co.uk is blocked from the sandbox). Check them on day one:
  `curl -sD- -o/dev/null 'https://www.bachatacalendar.co.uk/_vercel/image?url=<enc>&w=640&q=70'`.
- Old tabs: `scripts/cf-carry-assets.mjs` (manifest `cf-assets.json`, 7 days,
  plain names only). With `CF_VERCEL_ORIGIN=1` an `/assets/*` miss is fetched from
  the origin with the original request; anything but 200 non-HTML = 404 `no-store`
  (also without the var).
- `/api/version`: falls back to the build-time `VITE_VERCEL_DEPLOYMENT_ID`.
- Purge both: with `CF_VERCEL_ORIGIN=1`, POST `/api/revalidate` purges Workers Cache,
  then forwards the same POST to the origin (`fetch` on its own host, `redirect:
  manual`). Workers 4xx (bad secret 401, bad body 400) is returned and NOT
  forwarded; 200 only when both are 2xx; otherwise 502.

## Watch at the first test deploy
- Local `wrangler dev` of the full build sent a `fetch()` made INSIDE CachedApp back
  into CachedApp (seen in logs). A minimal two-entrypoint worker with the same
  cache config did not do this, so it looks like a local-dev artefact, but the
  stage A share-card cover fetch has the same shape. On a test deploy, check one
  `/_vercel/image` URL returns 200 image/webp (locally the looped fetch came back as a 400).
- That a same-zone `fetch()` from a Worker on a Route reaches the origin and not the
  Worker again is from the Workers Routes docs as remembered; developers.cloudflare.com
  was blocked here, so it was not re-read. Confirm before setting `CF_VERCEL_ORIGIN=1`.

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
