# REVIEW: website PR #2665 r2 (fix round after r1 BLOCK) venue add button at the top, flag off

Repo 123constante/bachata-website. Review branch `claude/review-2665-r2` from origin/main. Docs only: write the review doc `docs/review/2665-r2.md` there. Never edit the PR branch, never merge or approve. Never run `gh api`.

Size: 1 file, 80 lines (the review doc).

Read: `git fetch origin main claude/venue-add-top claude/review-2665-r1`. PR head expected d0b6017 (put the full `head <sha>` in the doc title).
r1 doc: `git show origin/claude/review-2665-r1:docs/review/2665-r1.md` (BLOCK on B1; nits N1-N5).
Fix diff: `git diff e15f2ee origin/claude/venue-add-top`. Handover: `docs/briefs/venue-add-top-fix1.handover.md` on the PR branch.

Depth: focused on the fix commit, plus a sanity pass of the whole PR diff for anything the fix broke. Saves path: be strict.

1. B1 closed? `venueListFor` in `p3/v2/WhereSheet.tsx`: cached row wins; else non-null picked city; else cached. Check nearby (prod shape city_name null) in cache and not in cache, and a just-created venue not in cache. NightCard `city_id` and EveryBody `default_city_id` payload + before row correct in each case.
2. N1 closed? `saveVenue` in `EveryBody.tsx` and `NightCard.tsx` return the result; WhereSheet `pickPicked` awaits and shows `where-save-error` (role=alert) on `{ok:false}`, add sheet closes, search text kept. Does a listed pick or a success path change? Does the error line clear on the next pick? Any unhandled promise, or setState after unmount (sheet closed by a successful save)?
3. Flag off = main still (error line only renders when `top`; `onSave` return value ignored by other callers). `grep -rn "WhereSheet\|saveVenue" src`.
4. Tests: nearby fixture is prod shape; mutation: revert `venueListFor` to the e15f2ee one-liner and confirm a test goes red, then undo. `npx vitest run src/modules/organiser/p3/new src/modules/organiser/p3/v2 src/modules/organiser/shared` green; `npx tsc --noEmit -p .` 0 errors in branch files; `npm run check:mojibake`.
5. Copy: error fallback uses `&rsquo;`; no raw Unicode punctuation in JSX/strings.

Verdict line exactly one: `## Verdict: PASS` / `## Verdict: PASS WITH NITS` / `## Verdict: BLOCK`, plus `## Hard-tier: PASS|FAIL`. Each finding: file:line, what breaks, for whom. `## Not verified` at the end.
