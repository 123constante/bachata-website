# Brief: Cloudflare Workers test run (local only, throwaway)
Brief-version: 2
Branch: claude/cf-spike-local
Lane: careful, Opus. Repo 123constante/bachata-website. One DRAFT PR, never merged.
Size: 8 files, 400 lines
Design: no screen: none (throwaway test run, nothing deploys)

## Goal
Find out whether the public site can run on Cloudflare Workers instead of Vercel with no visible change. Answer with measured evidence. Owner approved this plan 2026-12-22.

## What main lacks
- A Cloudflare Workers build of the site with a local run proof -- grep: @cloudflare/vite-plugin

## Files
- package.json
- package-lock.json
- vite.config.ts
- react-router.config.ts
- wrangler.jsonc (new)
- workers/app.ts (new)
- app/entry.server.tsx
- docs/review/cf-spike-local-report.md (new)

Other files may be changed if a test needs it; this branch is never merged. Say which in the report.

## What to build
Run each test locally (no Cloudflare account, no login, no deploy). Check current Cloudflare and React Router docs before writing config; do not rely on memory.
1. Render: build with the Cloudflare Vite plugin (upgrade Vite only as far as the docs require). Run in the local Workers runtime. Load `/`, one city page, one event page, one dancer page, one redirect, the sitemap and the ICS feed. Record status, headers and server time per page. List every Node or Vercel API that fails.
2. Share card: redraw one event card and one dancer card without `sharp`. Save old and new images side by side. Record time and bundle size.
3. Old files: show how a tab opened before a new version still loads its old asset files (today: `app/skewCookie.ts`).
4. Cache purge: prove tag purge as far as the local runtime allows. State plainly what only a real account can prove.
5. Bundle size and CPU time against the Workers Paid limits.

Use only public values already in the repo or CI for Supabase. Read only: no writes to any database. If no public values exist, use mocked data and say so. Never put a secret in a file or the PR.

## Do NOT touch
supabase/**, .github/**, vercel.json, middleware.ts (read it, do not change it), .env*, the density-exempt calendar files, src/components/ui/dialog.tsx.

## How to read this brief
Never run `gh api` (it hangs on a permission prompt). Use `git fetch origin brief/cf-spike-local && git show FETCH_HEAD:docs/briefs/cf-spike-local.md`.

## Done when
`docs/review/cf-spike-local-report.md` gives PASS, FAIL or NOT PROVEN for each of the 5 tests, with the command and output behind each, plus the work still needed and risks. One push; DRAFT PR titled "SPIKE, do not merge"; PR body lists checks run and what was NOT verified. CI may be red on this branch; do not spend time greening it. Last commit subject ends with the [worker-done ...] marker.
