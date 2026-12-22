# Brief: Cloudflare Worker header parity with Vercel + GitHub fallback for runtime secrets

Brief-version: 2
Branch: claude/cf-headers
Lane: careful, Opus. Repo 123constante/bachata-website. New PR against main.
Size: 9 files, 300 lines
Design: no screen: none (server plumbing, no visible change, Vercel stays live)

## Why
Route rehearsal on a test host, 2026-12-22 (Worker vs live Vercel, main 1c2b5ef635bf6e808d6ca38d037e802defcb14e5). Two header gaps:
- Live sends `strict-transport-security: max-age=63072000` on every response (pages, assets, api). The Worker sends none.
- Live `/terms` sends `Cache-Control: public, max-age=0, must-revalidate`. The Worker sends no `Cache-Control` at all.
And the deploy cannot take three runtime secrets that Vercel holds as sensitive values.

## Build

### A. HSTS
- Every response the Worker gives carries `strict-transport-security: max-age=63072000` (no includeSubDomains, no preload): pages, redirects, middleware answers, images (including 302 and error answers), `/assets/*` misses, `/api/*`, and the 508 loop answer.
- Static files served before the Worker (the generated `_headers` file) carry it too.
- Vercel builds must not change. Do not edit `vercel.json`.

### B. Default Cache-Control
- A Worker response from the app or middleware that has no `Cache-Control` gets `public, max-age=0, must-revalidate`, as Vercel does. An existing value is never replaced.
- It must not become storable by this change: without an explicit CDN directive the existing `cloudflare-cdn-cache-control: no-store` rule still applies.

### C. Runtime secrets from GitHub
- In `scripts/cf-deploy-env.mjs` add `SUPABASE_SERVICE_ROLE_KEY`, `REVALIDATE_SECRET`, `OG_BAKE_SECRET` to `GITHUB_FALLBACK`.
- Pass the three to the same workflow step that passes `IO_HEALTH_SECRET` in `.github/workflows/deploy-cloudflare.yml`, from `secrets.<SAME NAME>`. That job already uses environment `trusted`.
- Register what `.github/automation/secrets-register.json` requires for them (same style as `CLOUDFLARE_DEPLOY_TOKEN`, not created yet). The register's own check must pass.
- Update the secrets table in `docs/ops/cloudflare-workers.md`: owner pastes each value into environment `trusted`.
- Never print a value. A `[SENSITIVE]` or empty value is still never uploaded.

## Files
workers/app.ts
workers/gateway.ts
workers/redirects.ts
scripts/cf-deploy-env.mjs
.github/workflows/deploy-cloudflare.yml
.github/automation/secrets-register.json
docs/ops/cloudflare-workers.md

Tests may be added or extended (tests/cfDeploy.test.ts and the worker tests).

## What main lacks
- Any HSTS on the Worker -- grep: strict-transport-security
- Fallback for the three names -- grep: GITHUB_FALLBACK.*SUPABASE_SERVICE_ROLE_KEY

## Do NOT touch
supabase/**, vercel.json, middleware.ts, src/**, .env*, package.json versions, src/components/ui/dialog.tsx, other workflows. Create no secrets, routes or variables.

## Done when
A, B and C each have a test that fails on main. `CF_WORKERS=1` build and `npx wrangler deploy --dry-run` pass; ordinary build, `npm run lint` and `npm run test:unit` pass (if the sandbox stalls, say where). PR body has the "## Verified on real data" block. Last commit subject ends with the [worker-done ...] marker.
