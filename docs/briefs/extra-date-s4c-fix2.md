# Extra date S4c fix 2: two round 2 blockers

Size: 3 files, 20 lines
Design: docs/design/extra-date frames 39-43 (on branch brief/extra-date-s4)

Branch: claude/extra-date-s4c-banner (PR #3180), head 8b0d46bff69948f64621160d6b6b0f0bcccadff4. Review: branch claude/review-3180-r2, docs/review/3180-r2.md. Flag `organiserExtraDate`; flag off must not change.

1. `src/modules/event-page/bento/BentoPage.tsx` near line 946: the group chat card still renders the other night while the date check is pending. Add `state === 'ready' &&` to its condition, and assert it in the pending test (the case must fail without the fix).
2. `src/modules/event-page/bento/RemovedExtraDateScreen.tsx` line 11: drop `export` from `fetchRemovedExtraDate` (knip is red: 566 against baseline 565).
3. `removedExtraDatePage.test.tsx`: fix the copied header comment; restore the flag in `afterEach`.

Write docs/briefs/extra-date-s4c-fix2.handover.md: what was done, what was not verified.
