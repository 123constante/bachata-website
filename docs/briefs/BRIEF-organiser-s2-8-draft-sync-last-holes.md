# BRIEF S2.8: last holes before switch-on (B1, B2, N1, N3 from review 2975-r1)

Size: 2 files, 150 lines.
Branch: `claude/organiser-s2-8-draft-sync-last-holes`. One PR, max 5 files, 250 lines. Saves logic only: no new screen, no new text. Switch `organiserDraftV2` stays OFF. Inventory: write INVENTORY.md and a coverage line (covered N of N) before code.

Source: branch `claude/review-2975-r1`, file `docs/review/2975-r1.md` (B1, B2, N1, N3). Read it with `git fetch origin claude/review-2975-r1` then `git show FETCH_HEAD:docs/review/2975-r1.md`. S2.7 (#2975) is merged; work on top of main.

## Do-not-start check
`src/modules/organiser/p3/new/useCreateSave.ts` on main must contain `HIDE_GAP_MS`, `lastSendAt`, `ensureCity`, `earlyCreate`. If not, STOP and say so.

## Fixes (all in `useCreateSave.ts`)
1. **B1.** Save's own create step, catch (about lines 355-360): when the create got no answer and the row is found on read-back, set `earlyLanded.current = true` and `fieldsSent.current = null`, and keep `create` in `left`, so Try again writes the fields. Same idea as A2 on the early create.
2. **B2.** Count the 10 s gap from the last hidden-tab send only, not from the early create or a timer send. Use a separate ref (for example `lastHideSendAt`) set only by a hidden-tab send. Five hides in 10 s still send once. A change and a hide inside 10 s of the early create now sends once.
3. **N1.** A Venue whose city cannot be looked up must not save as Venue with no city when Go live is part of the same Save. Smallest safe rule: if the lookup fails, do not cache the failure for the life of the screen (retry on the next send), and if it still fails at Save with Go live, stop before go live with the existing "not saved yet" card instead of a refusal at the last step. If that needs a new text, STOP and report instead of inventing wording.
4. **N3.** In the lost-reply branch of `syncFields` add the payload's keys to `earlyKeys` before `rememberEarly()`, so an emptied field is cleared on the server on the next send.

## Failure list (test each; run each new test against unfixed main first; name them in the PR body)
B1 lost create reply then Save then Try again writes the fields; B2 change and hide inside 10 s of the early create sends once, five hides in 10 s send once; N1 lookup fails then recovers on the next send, Save with Go live and no city stops with the card; N3 lost reply then field emptied then next send carries the empty key; typed input kept on every refusal.

## Files
`useCreateSave.ts`, a new test file `serverDraft.last.test.tsx` under `src/modules/organiser/p3/new/__tests__/`, and edits to old tests that assume the old gap. Nothing else. More than 5 files or 250 lines: STOP and say so. If item 3 cannot be done inside the cap, do items 1, 2 and 4 and report item 3 as left.

## Done
`npx tsc --noEmit -p .` 0 errors; `npx vitest run src/modules/organiser/p3/new` green; `npm run check:mojibake` clean. PR body filled: `## Verified on real data` (read-only counts), `## Not verified`; delete the Phone QA section (no UI path). Leave the filled body in your last commit message if you cannot open the PR.
