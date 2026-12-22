# Brief: Cloudflare Workers second test run (throwaway)
Brief-version: 2
Branch: claude/cf-spike2
Lane: careful, Opus. Repo 123constante/bachata-website. One DRAFT PR, never merged.
Size: 8 files, 400 lines
Design: no screen: none (throwaway test run, nothing live)

## Start point
Branch from `origin/claude/cf-spike-local` (NOT from main): `git fetch origin claude/cf-spike-local && git checkout -B claude/cf-spike2 FETCH_HEAD`. Read `docs/review/cf-spike-local-report.md` first.

## Goal
The first run showed the site renders on workerd but redirects, middleware and caching are missing. Build those for the Worker so this window can deploy it to a throwaway workers.dev address and prove them with real data.

## What main lacks
- Worker-side redirects, bot middleware, hostname-safe caching and tag purge -- grep: ctx.cache

## Files
- workers/app.ts
- wrangler.jsonc
- workers/redirects.ts (new)
- app/routes/api.revalidate.ts (or the one module it purges through)
- .npmrc
- docs/review/cf-spike2-report.md (new)

Other files may be changed if a test needs it. Say which in the report.

## What to build (check current Cloudflare docs; do not rely on memory)
1. Redirects and headers: run every `vercel.json` redirect and header rule in the Worker, read from `vercel.json` itself (no hand-copied list). Table-driven script comparing status + Location for every rule.
2. Middleware: run `middleware.ts` unchanged from the Worker (it returns `next()` from `@vercel/edge` to pass through; handle that). Bot user agents get the same cards, noindex and 404s.
3. Workers Cache (`cache: { enabled: true }`): the cache key does NOT include the hostname, and this site serves different pages per subdomain. Use an uncached gateway entrypoint that calls a cached entrypoint and passes the host through `ctx.props`. Cookie / signed-in / no-store responses must never be cached. Map `Vercel-CDN-Cache-Control` -> `Cloudflare-CDN-Cache-Control` and `Vercel-Cache-Tag` -> `Cache-Tag`.
4. Purge: on Workers, `/api/revalidate` purges with `ctx.cache.purge({ tags })` from the cached entrypoint, and returns an error (never success) if the purge did not happen. Vercel behaviour unchanged.
5. `/assets/*` immutable (`_headers`, or in the Worker).
6. Build must work with `npm ci` on a clean machine (add `.npmrc` `legacy-peer-deps=true` if needed).

Test-only helpers (spike only, never for merge): `?__host=<hostname>` sets the hostname the app sees; `Server-Timing` stays. Runtime Supabase URL and publishable key must come from the environment at deploy time: remove the placeholder `vars` from `wrangler.jsonc`.

## Do NOT touch
supabase/**, .github/**, vercel.json, middleware.ts (read only), .env*, the density-exempt calendar files, src/components/ui/dialog.tsx.

## How to read this brief
Never run `gh api` (it hangs on a permission prompt). Use `git fetch origin brief/cf-spike2 && git show FETCH_HEAD:docs/briefs/cf-spike2.md`.

## Done when
`CF_WORKERS=1` build passes and a local workerd run shows: every redirect rule matching, a bot UA getting the card, two different `?__host=` values never sharing a cached page, and purge-by-tag turning a HIT into a MISS (or NOT PROVEN with the reason). `docs/review/cf-spike2-report.md` records command + output for each, plus the exact build command and the exact `wrangler deploy` command (worker name `bc-spike-tmp`, workers.dev only, no routes, no custom domain). One push; DRAFT PR titled "SPIKE 2, do not merge"; CI may be red, do not spend time greening it. Last commit subject ends with the [worker-done ...] marker.
