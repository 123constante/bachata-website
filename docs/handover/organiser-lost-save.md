# Handover: organiser-lost-save (P536, P531)

Branch `claude/organiser-lost-save`. PR: NOT opened (this run had no `gh`, plain git only). The PR body is ready in
`docs/handover/organiser-lost-save-pr-body.md`, and both label checkers exit 0 on it.

## Done
- P536 root cause and fix: `onboarding/gate.ts` `KeptForward`, mounted in `v2/EditorGate.tsx`. Inventory, root
  cause and GAPs: `docs/handover/organiser-lost-save-inventory.md`.
- P531: `v2/ClassInvites.tsx` Resend now uses `networkMode: 'always'`, `withTimeout(SAVE_TIMEOUT_MS)`, NO_REPLY_COPY,
  and shows a late reply's link.
- Tests: `screens/__tests__/keptVenuePick.test.tsx` covers gate completed (red on main), gate closed, a non-onboarding
  refusal, and a plain visit. `v2/__tests__/classInvites.test.tsx` covers offline and timeout plus late reply (both red
  on main). The closed-invite case is the existing test.

## Coverage against the inventory
23 of 23 rows are covered. Fixed: P536 and P531. Still open (outside the brief): G1 (a kept Repeat edit on v2), G2
(the `/edit` leave guard), G3 (the forward written three times).

## Verified
- vitest src/modules/organiser: 610 files, 18854 passed.
- tsc run on the final commit: 0 errors in branch files.
- check:mojibake: clean.

## Not verified
- check-knip: it cannot load vite.config.ts in this sandbox (missing `@cloudflare/vite-plugin`). I checked by hand:
  `useKeptForward` is not exported, and `KeptForward` is imported by EditorGate.
- Prod shape survey, the 390x844 and 320 browser walks, pre-ship and the lint chain, PR checks, and the preview URL.

## Next
Open the PR from the branch using the body file, run CI, and do the owner phone walk.
