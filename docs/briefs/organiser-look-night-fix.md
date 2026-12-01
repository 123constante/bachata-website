Branch: claude/organiser-look-night
Size: 4 files, ~160 lines
Brief-version: 2
Model: sonnet
Lane: careful

# WEBSITE: fix PR #2699 review nits (Night page new look, same branch, same PR)

Independent review of #2699 head f88b8b85a = PASS WITH NITS; the owner rule "never drop a control" makes F1, F2, F3, F4, F6 must-fix. Push to the SAME branch `claude/organiser-look-night` (PR #2699). NEVER run `gh api`. Inventory: add one line per fix to `docs/design/organiser-look-night-INVENTORY.md`, keep the coverage count.

## What main lacks
- The V2 files are not on main yet (they live in PR #2699): `R4NightV2.tsx`, `R4CancelSheetV2.tsx`, `r4NightV2.matrix.test.tsx`. Fixes edit those plus `R4Night.tsx`. -- #2699

## Files
1. F1 `R4NightV2.tsx`: Share must show when `nightOn` is false too (live series whose next night is cancelled; old screen kept Share). Render the Share row (and the `shareWhy` line) in the no-night face, disabled with `shareWhy` as today.
2. F2 `R4NightV2.tsx`: the "We could not read ticket sales just now" line shows ONLY when the door read errored. Pass `doorRead.isError` (and pending) from `R4Night.tsx`; while pending show nothing (no flash).
3. F6 `R4Night.tsx`: replace `toast.show(d as never)` with the `Done` type from StatusSheet (as the old code did); no `as never`.
4. F3 tests: render `R4Night` itself with flag OFF (old DOM, no `data-v2`) and flag ON (V2 present, correct nightDate, sold, door passed through), plus no-night face has Share.
5. F4 tests, new file `r4CancelSheetV2.test.tsx`: sold line singular and plural; nothing when sold is null or 0; "Keep the night" calls `onClose`; Cancel button disabled until a reason is picked; the go command is invoked once.
6. F5: the test titled "no share-as-big-button" must assert it; tap-target test also covers share-row, guests-row and the chips (>= 44px).
7. F8 copy: cancel does NOT refund or notify people. The sheet line must not promise a refund or a message. Keep "N people have tickets." plus the true line already there; do not add refund wording.

## Do not touch
Everything else. No new reads. No model change. supabase/**, workflows, scripts/**, r4.css, r4NightModel.ts.

## Done when
`npx vitest run src/modules/organiser/p3/r4` green (paste counts), `npm run typecheck`, `npm run check:mojibake`. Final commit subject: `fix(organiser): Night look review fixes [worker-done <ticket>]`. Update the PR body (keep Verified on real data, honest Not verified).
