# Brief: Cloudflare stage A, review fixes
Brief-version: 2
Branch: claude/cf-website
Fix-of: #3526
Lane: careful, Sonnet. Repo 123constante/bachata-website. Push to the existing PR.
Size: 6 files, 120 lines
Design: no screen: none (build plumbing, no visible change)

Never run `gh api`. Read this brief with `git fetch origin brief/cf-website && git show FETCH_HEAD:docs/briefs/cf-website-fix.md`.

## Goal
Make PR #3526 green and close two review findings. The ordinary (Vercel) build must behave exactly as before.

## Files
knip.json
workers/redirects.ts
app/lib/ogCardRender.ts
tests/cfWorkersGateway.test.ts
tests/ogCardEmoji.test.ts

## What main lacks
- Knip entries for the Workers files -- grep: workers/sharp-shim

## Fix
1. `knip` check is red (6 packages reported unused). They are used by `workers/sharp-shim.ts`, reached only through the CF alias in `vite.config.ts`. Fix in `knip.json` (entry `workers/app.ts` and `workers/sharp-shim.ts`, project `workers/**/*.ts`). Do not touch the knip baseline. Run `node scripts/check-knip.mjs`: exit 0.
2. `assetsHeadersFile()` in `workers/redirects.ts` writes only the `/assets/(.*)` rule. Static files from `public/` are served before the Worker runs, so on Workers they lose the `vercel.json` `/(.*)` security headers. Write that rule into `_headers` too (Cloudflare pattern `/*`), generated from `HEADER_RULES`, no duplicated values. Add a test.
3. First merge `origin/main` into the branch. PR #3528 (P520) landed there with `cardText` in `app/lib/ogCardText.ts`: resolve `app/lib/ogCardRender.ts` in favour of main's helper, delete this branch's `stripCardEmoji` and its duplicate test (`tests/ogCardEmoji.test.ts`). Every text drawn on a card must still pass through `cardText`, and empty text must never reach the renderer.

## Done when
knip passes, the changed tests pass, `npx tsc --noEmit -p .` has no error in touched files, PR checks green apart from the review label.
