## Summary
- Brief: `brief/cf-headers` `docs/briefs/cf-headers.md` (sha 73c6b3e9). Cloudflare Worker header parity with live Vercel, and a GitHub fallback for three runtime secrets. Vercel builds unchanged (`vercel.json` untouched).
- **A. HSTS.** `Gateway.fetch` now has one exit, `withHsts(await this.#route(request))`, so every Worker answer (pages, redirects, middleware, images incl. 302/errors, `/assets/*` misses, `/api/*`, the 508 loop answer) carries `strict-transport-security: max-age=63072000` (no includeSubDomains, no preload). The generated `_headers` gets a `/*` block with the same header for static files.
- **B. Default Cache-Control.** `toCloudflareCacheHeaders(..., { defaultCacheControl: true })` from `render()` and the middleware answer: no `Cache-Control` -> `public, max-age=0, must-revalidate`. An existing value is never replaced; the default is added after the store decision, so `cloudflare-cdn-cache-control: no-store` still applies without an explicit CDN directive.
- **C. Secrets.** `SUPABASE_SERVICE_ROLE_KEY`, `REVALIDATE_SECRET`, `OG_BAKE_SECRET` join `GITHUB_FALLBACK`; passed to the split step from `secrets.<SAME NAME>` (job already in environment `trusted`); registered `exists: false` with `absent_readers` (CLOUDFLARE_DEPLOY_TOKEN style), added to `tier_a`, `SUPABASE_SERVICE_ROLE_KEY` dropped from `tier_a_plan_only` (now an entry). A fallback that is `[SENSITIVE]` or empty is never uploaded. Docs table updated: owner pastes each value into environment `trusted`.
- Tests: new `tests/cfHeaders.test.ts` (A, B, C each fail on main 1c2b5ef: 17 of 20 red there), two existing assertions updated.

## Verified on real data
- Shapes surveyed: no DB read needed (server header plumbing, no data shape). Real Worker answers measured with `wrangler dev --local` on the `CF_WORKERS=1` build: `/terms` 200 (`Cache-Control: public, max-age=0, must-revalidate`, HSTS), `/` 307 middleware (default CC, HSTS, CDN no-store), `/assets/missing.js` 404 (no-store kept, HSTS), `/_vercel/image` 400 (its own CC kept, HSTS), `/favicon.ico` static via `_headers` (HSTS).
- Checks run: vitest cf suites 245/245; `CF_WORKERS=1 npm run build` ok, `_headers` ends with the HSTS block; `npx wrangler deploy --dry-run` ok; ordinary `npm run build` ok (no `_headers`, Vercel output unchanged); `npm run typecheck` 0 errors; `check:secrets-register` OK; `check:mojibake` OK; `check-knip` no new findings.
- NOT verified: no deploy to Cloudflare (no token here) and no comparison against live Vercel from this sandbox; `npm run test:unit` full suite stalled at the 10-minute sandbox limit after 965 files, whose only failures were live-DB/network contract tests and a temp-repo precondition test, none touching these files; `npm run lint` has 8 red links, all in `src/` files this PR does not touch (pre-existing on main), and `check:secrets-register` is green in it; the three GitHub secrets do not exist yet (owner adds them).

Preview: Vercel preview builds per push (no UI change; the Worker code is not in the Vercel build).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiAen8gsL5fpNZT6bXN
