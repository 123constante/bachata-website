Branch: claude/organiser-look-create-b
Size: 3 files, ~120 lines
Brief-version: 2
Model: sonnet
Lane: careful

# WEBSITE: fix PR #2698 review FAIL: step 3 must not auto-pick Free (same branch, same PR)

Independent deep review r1 of #2698 head 225b397 = FAIL. Doc: file `docs/review/2698-r1.md` on branch `claude/review-2698-r1` (git fetch that branch, read the file from FETCH_HEAD). Push to the SAME branch `claude/organiser-look-create-b`. NEVER run `gh api`. Owner rule: save payload and behaviour stay exactly as the old flow; never drop a working control.

## What main lacks
- Step 3 still silently sets pay to Free on Next and shows Free as chosen when nothing is saved. -- #2698

## Files
All in `src/modules/organiser/p3/new/CreateStepsV2.tsx`, `CreateStepsV2.parts.tsx` (only if needed), `__tests__/createStepsV2.matrix.test.tsx`, `docs/design/organiser-look-create-INVENTORY.md` (counts, row notes).
0. Inventory first: re-read the Part B section of `docs/design/organiser-look-create-INVENTORY.md`, then list each fix below against it; end with an updated coverage count.
1. F1: remove the auto-Free in Next (CreateStepsV2.tsx ~:382). Free tile selected only when `d.pay` really includes 'free'; with empty pay NEITHER tile looks chosen. Next on step 3 with empty pay behaves exactly as the old form (same validation, draft sends no payment_methods, Go live still asks how dancers pay). Typed prices with no pay method are still sent as before (fix ~:335 so they are not hidden).
2. F2: Ticket link row (~:346): show it only when the sheet it opens has a ticket-link field, or point it at the same sheet/field the old form used. No dead row.
3. F3: replace the raw en dash at ~:306 with `–` (JSX: `&ndash;`).
4. F4 tests (write first, see red): (a) Next on step 3 with empty pay leaves pay empty and the saved payload equals the old flow's; (b) neither tile selected by default; (c) failed save keeps typed input; (d) dates and repeat controls still on step 2. Fix the "same payload" test so it does not tap Free itself.

## Do not touch
Everything else, esp. `useCreateSave.ts`, `model.ts`, `CreateFlow.tsx`, `sheets.tsx`.

## Done when
`npx vitest run src/modules/organiser/p3/new` green (paste counts), `npm run typecheck`, `npm run check:mojibake`. Final commit subject: `fix(organiser): step 3 never picks Free for you; ticket link row; en dash escape [worker-done <ticket>]`. Update PR body only if a line is now wrong.
