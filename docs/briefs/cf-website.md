# Brief: Cloudflare stage A: the Worker runtime, production grade
Brief-version: 2
Branch: claude/cf-website
Lane: careful, Opus. Repo 123constante/bachata-website. One normal (not draft) PR into main.
Size: 15 files, 1500 lines (lockfile not counted)
Design: no screen: none (build plumbing, no visible change, Vercel stays live)

## Start point
Branch from `origin/main`. The working spike is `origin/claude/cf-og` (it contains spikes 1-3): bring its code over by file, do not merge the branch. Read `docs/review/cf-spike2-report.md` and `docs/review/cf-og-report.md` there. Never run `gh api` (it hangs on a permission prompt); read this brief with `git fetch origin brief/cf-website && git show FETCH_HEAD:docs/briefs/cf-website.md`.

## Goal
Move off Vercel to Cloudflare Workers with no visible change. This job makes `CF_WORKERS=1` a production-quality build of the public site. The ordinary (Vercel) build must behave exactly as today.

## Proven on a real deploy (2026-12-22)
- Workers Cache: MISS then HIT on event, teachers, ICS and share-card responses; `ctx.cache.purge({ tags })` gives a fresh MISS.
- CPU: warm page render 12-40 ms, cold up to ~490 ms, share card ~1 s (max 1.6 s).
- Redirects, headers, sitemap, ICS and share cards matched the live site.

## Build
1. Port from the spike: `workers/app.ts`, `workers/redirects.ts`, `workers/sharp-shim.ts`, `wrangler.jsonc`, the CF_WORKERS parts of `vite.config.ts` and `react-router.config.ts`, the web-streams path in `app/entry.server.tsx`, the Workers purge path in `app/routes/api.revalidate.tsx`, and the `redirect: "manual"` change in `app/lib/ogCardRender.ts` / `app/routes/advertising-stop.tsx` with their tests.
2. Remove everything spike-only: `X-Spike-*` headers, `SPIKE` comments, throwaway scripts and reports.
3. `?__host=` hostname override: honour it ONLY when the runtime var `CF_HOST_OVERRIDE` equals `1` (unset in production). Test that without the var it changes nothing.
4. `wrangler.jsonc`: name `bachata-website`; top-level `"cache": { "enabled": true }`; default export cache disabled; `CachedApp` cache enabled; `workers_dev: true`; no routes (they are added at the switch).
5. Dependencies: the spike's lockfile diff is ~11,000 lines because of `.npmrc legacy-peer-deps=true`. Do not accept that. Keep every package version already on main unchanged and add only what Workers needs (use `overrides` or pinned compatible versions instead of `.npmrc` if possible). If impossible, say exactly which peer conflicts and list every existing package whose version changes.
6. Purge: a failed or rate-limited purge must answer 502, never 200.
7. Share cards, both builds: live title cards draw emoji as empty boxes. Strip emoji (and the joiners/variation selectors that go with them) from text drawn onto cards. Accented and non-Latin letters and digits stay. Add a test.
8. Move the spike's redirect table check into vitest, and add tests for: header rules; `Vercel-CDN-Cache-Control` / `Vercel-Cache-Tag` mapping; never stored when `Set-Cookie`, `private`, `no-store` or no CDN directive; authorization or auth-cookie requests never reach the cache; two hosts never share a cache key.

## Files
workers/app.ts
workers/redirects.ts
workers/sharp-shim.ts
wrangler.jsonc
vite.config.ts
react-router.config.ts
app/entry.server.tsx
app/routes/api.revalidate.tsx
app/lib/ogCardRender.ts
app/routes/advertising-stop.tsx
package.json
package-lock.json

Tests for the above may be added.

## What main lacks
- A Workers entry that serves the site -- grep: CachedApp
- A Workers-safe replacement for sharp -- grep: sharp-shim

## Do NOT touch
supabase/**, .github/**, vercel.json, middleware.ts, .env*, the density-exempt calendar files, src/components/ui/dialog.tsx. Image URLs (`/_vercel/image`), `VERCEL_*` env reads, skew cookie and deploy workflows are later jobs: list in the PR what each still needs on Workers, change none.

## Done when
`CF_WORKERS=1` build passes and `npx wrangler deploy --dry-run` succeeds (report gzip size); local workerd serves a public page, a redirect and `/api/og/card` 200 image/jpeg; the ordinary build, `npm run lint` and `npm run test:unit` pass; no existing dependency version changed (or each is listed). PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:). No UI path changed. Last commit subject ends with the [worker-done ...] marker.
