# BRIEF face-photo s5 fix 3: no raw Unicode punctuation in the new test

Size: 1 file, 3 lines. Branch: `claude/face-photo-s5` (existing, PR #3127). No new PR.

`tests/client/dancerAppReviewFixes.test.ts` (S8) fails on `src/modules/dancer-app/screens/photo/__tests__/photoFaceCheck.test.tsx`
lines 110, 155, 210: raw curly apostrophe and ellipsis. Write them as `\u2019` and `\u2026` escapes. No other change.
Run `npx vitest run tests/client/dancerAppReviewFixes.test.ts src/modules/dancer-app/screens/photo` (all pass).

## Design
No UI change (test file only). Spec: `docs/design/face-photo-s5-spec.md`.
