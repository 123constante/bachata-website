Branch: claude/organiser-look-events
Size: 2 files, ~60 lines
Brief-version: 2
Model: sonnet
Lane: careful

# WEBSITE: fix2 for PR #2693, last visible differences from the mockup (same branch, same PR)

Review of head d756b78 = PASS WITH NITS; owner rule "exact build as the mockup" means fix these before the owner looks. NEVER run `gh api`. INVENTORY.md: no new screens; add one line per fix to the existing notes.

## What main lacks
- The fixes below are not in `R4EventsV2.tsx` yet (file only exists on the PR) -- #2693

## Files
Only `src/modules/organiser/p3/r4/R4EventsV2.tsx` and `src/modules/organiser/p3/r4/__tests__/r4EventsV2.matrix.test.tsx`:
1. Remove the orange "Events" kicker from the top card (mockup screen 1 has only the big number, its label and the button). Check the mockup file for the empty faces (screens 2) and keep a kicker only where the mockup shows one.
2. Event rows: no chevron; each row ends with the tag only (as the mockup). The Past nights count row keeps its chevron.
3. Spacing as the mockup: number-to-label gap 10 (was 12), kicker margin 6 (was 8) where a kicker still exists, page section gap 24 (was 28).
4. Opening Past nights must not add a second "Past" heading: the "Past nights" heading shows once.
5. Second line of a row: keep what the model returns, but if it starts with the same date text the date block already shows (weekday + day), do not repeat it in the row; show place and time only, joined with " &middot; " (mockup: "Leeds · 8pm"). Display-only, in R4EventsV2.tsx, no model change. If the text cannot be split safely, leave it as the model gives it and say so under Not verified.
6. Redirect test: assert the redirect target path, not only that the screen is gone.

## Do not touch
Everything else. No model change, no r4.css.

## Done when
`npx vitest run src/modules/organiser/p3/r4` green (paste counts), `npx tsc --noEmit -p .`, `npm run check:mojibake`. Final commit subject: `fix(organiser): Events look fix2 [worker-done <ticket>]`. Keep PR body labels (Verified on real data, Phone QA) with honest Not verified.
