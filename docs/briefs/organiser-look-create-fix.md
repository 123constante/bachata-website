Branch: claude/organiser-look-create
Size: 3 files, ~200 lines
Brief-version: 2
Model: sonnet
Lane: careful

# WEBSITE: fix PR #2696 so the 4-step create keeps what production create already has (same branch, same PR)

Independent deep review of #2696 head c9f49ff70 = FAIL (review doc: `git show origin/claude/review-2696-r1:docs/review/2696-r1.md`). Logic and save path fine. The worker copied the plain create form, but production runs the CREATE_LOOK path (plans/FLAG-LOG.md lines 59, 66-67, 101: CREATE_LOOK, people picker, Stripe nudge v2, teacher prefill all ON). The new steps must keep every one of those. Owner rule: never drop a working control. Push fixes to the SAME branch `claude/organiser-look-create` (PR #2696). NEVER run `gh api`.

## What main lacks
- The 4-step shell lacks the production create wiring: teacher people picker + prefill, Stripe nudge in the price sheet, leave guard. -- #2696

## Files
All in `src/modules/organiser/p3/new/CreateStepsV2.tsx`, `CreateStepsV2.parts.tsx`, `__tests__/createStepsV2.matrix.test.tsx`, and the inventory `docs/design/organiser-look-create-INVENTORY.md` (counts only; if a 4th source file is needed, ask for nothing: keep within these 4).
1. Teachers: mirror `CreateFlow.tsx:223-230, 549`: `teachersOn` from the same people-picker flag, `teachPrefill` query handled as today, and use `SessionsSheetLook` (same as production) where CREATE_LOOK is on, `SessionsSheet` otherwise. Remove the hard-coded `teachersOn = false` (CreateStepsV2.tsx:97).
2. Stripe nudge: mirror `CreateFlow.tsx:231, 553`: real `useStripe(...)` argument and pass `stripe` to the price sheet (CreateStepsV2.tsx:98, :308).
3. Leave guard: mirror `CreateFlow.tsx:240-269, 554-560` (phone back button, top-bar Back, tab close). Back/Cancel on every step, including step 1 Cancel, goes through the same leave sheet when the draft has typed input or a cover; step 1 Cancel must not be a plain link.
4. Scroll lock behind an open sheet (`CreateFlow.tsx:200-207`), the "Party, no times yet" label on the Sessions row, and step 1 note `COPY.kindNote`: restore as today.
5. HTML/escape: replace raw `…` at CreateStepsV2.tsx:133 with `…` and the en dash at :239 with `–` (as the old form does).
6. Inventory: row 24 says CREATE_LOOK is "default off": it is ON in production. Correct it and rows 9, 12, 21; update the coverage count; add one line per fix above.
7. Tests (write first, see red): with the create look and people picker flags ON: teacher sheet shows the picker and prefill from `?teachPrefill`; price sheet shows the Stripe nudge when payouts are not set up; Back with typed input opens the leave sheet and keeps the draft; Go live under the new switch sends the same command as the old form; partial, details, discardFailed and onboarding-gate cards render inside the new flow; flyer handoff and `LANDED_PARAM` still land. Existing tests stay green.

## Do not touch
Everything else. No change to `useCreateSave.ts`, `model.ts`, `CreateFlow.tsx` (unless one line is needed to export a shared hook, then say so in the PR).

## Done when
`npx vitest run src/modules/organiser/p3/new` green (paste counts), `npm run typecheck`, `npm run check:mojibake`. Final commit subject: `fix(organiser): 4-step create keeps teachers, Stripe nudge and leave guard [worker-done <ticket>]`. Update the PR body (keep Verified on real data + Phone QA blocks, honest Not verified).
