# Extra date S4b fix 2: knip red and two small wording nits

Branch: `claude/extra-date-s4b-remove` (PR #3179). Flag `organiserExtraDate`, off.

Size: 3 files, 40 lines
Design: frozen mockup frame docs/design/extra-date/06-remove-sheet (branch brief/extra-date-s4)

Read first: `docs/review/3179-r2.md` on branch `claude/review-3179-r2`.

Changes, all in `src/modules/organiser/p3/v2/RemoveExtra.tsx`:
1. CI `knip` is red: `removeDateCommand` is exported but only used in its own file. Drop the `export` (keep any test green).
2. The offline message ends "What you typed is still here." Nothing is typed in the remove sheet, so the remove sheet must not show that last sentence. The shared message stays unchanged for other screens.
3. If the remove call throws, show the usual generic refusal line, never the raw error text.

Files (at most 3): `RemoveExtra.tsx`, `__tests__/removeExtra.test.tsx`, handover `docs/briefs/extra-date-s4b-fix2.handover.md`.

Checks: tests for 2 and 3; run the tests, `npx knip` and `tsc` on the branch files.
