# BRIEF city-home-2-fix (review fixes on PR #3026, branch claude/city-home-2)

Size: 3 files, about 60 lines. Branch claude/city-home-2 (existing PR #3026, push to it). Read the review first:
`git fetch origin brief/city-home-2-fix` then `git show FETCH_HEAD:docs/review/3026-r1.md` (landed on this brief branch).

Fix:
1. F1 (must): `app/routes/home.tsx` ~line 119: the 301 uses `redirect(...)`. Use `redirectDocument` from
   react-router instead: `throw redirectDocument("/" + url.search, 301)`. A document request stays a plain 301
   with Location; a client `.data` request forces a full document load of "/" so a stale tab (old root answer,
   homeOnRoot false) cannot loop between clientLoader and the 301. Confirm `redirectDocument` exists in the
   installed react-router version and accepts a status; if it does not take a status, set the status via
   init `{ status: 301 }` the way the lib requires. Update the existing tests that assert the redirect.
2. F2: in `app/routes/home.london301.test.ts` assert the response carries `X-Remix-Reload-Document: true`
   (or whatever redirectDocument sets in this version) and status 301 and Location "/" (query kept).
3. F3: same file: assert the 301 has NO `Vercel-Cache-Tag` header.
4. F5: one row in `src/lib/cityPath.test.ts` for the LONDON_301 state (reverting the cityPath.ts line fails it).
5. F6: fix the three stale comments the review names (AnimatedRoutes.tsx:206, menuModel.ts:57, index.tsx:12-26)
   so they describe the switch state truthfully. Comments only.
F4 (sitemap/canonical/purge read raw HOME_ON_ROOT): do NOT change; add one line to HANDOVER-city-home-2.md
saying rollback = LONDON_301=false only, and sitemap/canonical/purge follow HOME_ON_ROOT by design.

Do NOT turn any switch on. Run `npm run typecheck`, the touched vitest files, `npm run lint`.
Last commit subject ends with the worker-done marker from your prompt. One push to claude/city-home-2.
