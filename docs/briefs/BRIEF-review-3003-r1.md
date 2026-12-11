# Brief: independent QUICK review of PR #3003

Size: 1 files, 40 lines

Review only. Repo Website, PR #3003 (branch claude/seo-event-links-p1, head 26f6bec5886822ca8c6fa4ff32f1239856471324). Do NOT edit the PR branch. Never run `gh api`; use plain git (`git fetch origin claude/seo-event-links-p1`, `git diff origin/main...FETCH_HEAD`).
Design: not UI, no design needed (SEO JSON-LD addresses only; plan plans/FEATURE-event-titles-data.md journey 1).

## What the PR claims
`src/lib/buildEventListJsonLd.ts` now uses `absoluteEventHref(origin, e)` (from `src/lib/seo/eventHref.ts`) instead of `${origin}${eventHref(e)}`, so with the short-address flag ON the home ItemList urls are `https://<slug>.bachatacalendar.co.uk/` and not `https://www...https://...`. Tests in `tests/buildEventListJsonLd.test.ts`.

## Check
1. Diff touches only those two files; no other behaviour change.
2. Flag OFF output is byte-identical to before for slug, null slug, reserved slug.
3. `Index.tsx` (the caller) passes an origin without trailing slash; no double slash.
4. Tests are real: revert the one-line source change locally and confirm the flag-ON case FAILS; run `npm run test:unit -- buildEventListJsonLd eventHref`.
5. Any other caller of buildEventListJsonLd affected?

## Output
Write `docs/review/3003-r1.md` on branch claude/review-3003-r1 with exactly one line `## Verdict: PASS` or `## Verdict: PASS WITH NITS` or `## Verdict: BLOCK`, a line `head 26f6bec5886822ca8c6fa4ff32f1239856471324`, then findings (file:line, one line each) and a "Not verified" list. Push the branch.
