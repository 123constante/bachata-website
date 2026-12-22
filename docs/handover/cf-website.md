# Handover: Cloudflare stage A, Worker runtime (claude/cf-website)

Brief: `brief/cf-website:docs/briefs/cf-website.md` (v2). Ticket dt_bddcf6afaed8.

## Review fixes (brief `docs/briefs/cf-website-fix.md`, ticket dt_6938feb121c3)
- Merged `origin/main` (P520). Card text now uses main's `cardText`; `stripCardEmoji`
  and `tests/ogCardEmoji.test.ts` are gone. Empty strings are checked after cleaning.
- `_headers` now also carries the vercel.json `/(.*)` security headers as `/*`.
- `knip.json` lists the Workers entries; three unused exports removed
  (one in `workers/gateway.ts`, outside the brief's file list). Baseline untouched.
- Local: check-knip exit 0; gateway + OG tests pass; tsc 0 errors in branch files.
- Not verified: PR #3526 checks and body (this routine cannot read or edit the PR);
  no CF_WORKERS=1 build or real deploy re-run for the `_headers` change.
- The PR body below predates this: its `stripCardEmoji` wording is historical.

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
- Share cards (both builds): `stripCardEmoji` in `renderText` + both title paths.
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

## Still needed on Workers (later jobs, unchanged here)
- `/_vercel/image` URLs: need Cloudflare Images / a resize route.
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
