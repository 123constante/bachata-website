# Brief: Cloudflare stage B fix round: review r1 findings on PR #3530

Brief-version: 2
Branch: claude/cf-website-b
Lane: careful, Opus. Repo 123constante/bachata-website. Push to the existing PR #3530 (no new PR).
Size: 15 files, 1500 lines (whole PR against main)
Design: no screen: none (server plumbing, no visible change, Vercel stays live)

## Start point
Check out `origin/claude/cf-website-b` (head 296bf9a10446273f99faab06e0b48f574c1443f0) and add commits. No force push. The original brief is `docs/briefs/cf-website-b.md` on brief/cf-website-b and still applies. The review is file `3530-r1.md` in the docs review folder on branch `claude/review-3530-r1`. Never run `gh api`.

## Goal
Fix findings 2, 3, 4 and 5. Finding 1 is FALSE: `scripts/cf-carry-assets.mjs` writes `cf-assets.json` into the new build itself. Do not add a second writer. Findings 6, 7, 8 need no code.

## Build

### A. Loop guard on both origin fetches (finding 2)
- `assetMiss` and `revalidateBoth` add a request header `x-cf-hop: 1` to the fetch they send to the origin.
- A request that already carries that header must not be forwarded to the origin again: answer 508, `no-store`, never cached.
- Do not add `global_fetch_strictly_public`.
- Keep cookies and Authorization on the forwarded request as today.

### B. A throw in the Workers leg (finding 4)
- In `revalidateBoth`, if the Workers purge throws, the origin is still called and the answer is 502. A bad secret still returns 401 and is not forwarded.

### C. Image headers as live (finding 5)
Seen on live `www.bachatacalendar.co.uk/_vercel/image` on 2026-12-22 (re-check with `curl -sD-`):
- 200: `Cache-Control: public, max-age=2678400, must-revalidate`, `vary: Accept`, `content-disposition: inline; filename="<last path segment of the source url>"`, `content-security-policy: script-src 'none'; sandbox;` (drop the extra `frame-src 'none';`).
- 400 (disallowed host, width or quality): `text/plain; charset=utf-8`, `Cache-Control: public, max-age=14400, must-revalidate`.
- Source 404: same `max-age=14400` cache header. Check which status live gives for a missing source and match it.
- The filename must be safe to put in a header (no quotes, control characters or non-ASCII; never let it throw).
- The 302 fallback stays `no-store`. A 5xx answer stays `no-store`.
- An error answer must not be stored by Workers Cache for longer than those 14400 seconds.

### D. Handover (finding 3)
In `docs/handover/cf-website.md` add to the deploy-job settings: the job must set `VERCEL_DEPLOYMENT_ID` at build time (a unique value per deploy), or `/api/version` returns "" and `app/lib/staleTab.ts` skips its check. Also note that non-WebP clients get the source format after the switch (live sends WebP even for `Accept: image/png`).

## Files
workers/app.ts
workers/gateway.ts
workers/images.ts
docs/handover/cf-website.md

Tests for the above may be added.

## What main lacks
- A loop guard on origin fetches -- grep: x-cf-hop

## Do NOT touch
supabase/**, .github/**, vercel.json, middleware.ts, src/**, .env*, package.json versions, src/components/ui/dialog.tsx. No secrets, routes or deploy workflow.

## Done when
Each of A, B and C has a test that fails on head 296bf9a10. `CF_WORKERS=1` build and `npx wrangler deploy --dry-run` pass; ordinary build, `npm run lint` and `npm run test:unit` pass (if the sandbox stalls, say where). PR body "## Verified on real data" block is updated. Last commit subject ends with the [worker-done ...] marker.
