# BRIEF S2.9: close the two holes left by review 2976-r1 (F1, F2)

Size: 3 files, 120 lines.
Branch: `claude/organiser-s2-9-hide-gap-lost-create-keys` (new, from main). One PR, max 5 files, 250 lines. Saves logic only: no new screen, no new text. Switch `organiserDraftV2` stays OFF. Inventory: write INVENTORY.md and a coverage line (covered N of N) before code. Put it in `docs/INVENTORY-organiser-s2-9.md`.

## Source
Review `docs/review/2976-r1.md` on branch `origin/claude/review-2976-r1` (read it with `git fetch origin claude/review-2976-r1` then `git show FETCH_HEAD:docs/review/2976-r1.md`). Read sections F1 and F2 first. File: `src/modules/organiser/p3/new/useCreateSave.ts` (main, after PR #2976).

## Fix F1: a hide that sends nothing must not start the 10 s gap
`onHide` sets `lastHideSendAt` before it knows whether anything was sent. Start the gap only when a send really went (for example set it only if `lastSendAt` moved during the flush, or set it inside `syncFields` when the trigger was a hide). Case to prove: create lands, hide with nothing new typed (0 sends), type "Salsa 1", hide again inside 10 s: it must send 1. A hide that did send still holds back the next hide for 10 s. Leaving and Save still always send.

## Fix F2: lost create reply, field emptied before Try again, must clear on the server
In the catch where B1 sets `earlyLanded` true and clears `fieldsSent` after a lost create reply (read-back found the row), add the keys of the create step's payload to `earlyKeys` (same idea as N3), so Try again clears a field the earlier create carried and the person has since emptied. Case to prove: create with a description lands, reply lost, read-back fails on the first try; description emptied; Save (second create refused, row found, partial card); Try again must send the description key as emptied.

## Do
1. `git fetch origin main`, create the branch from `origin/main`.
2. Write the two tests first (new file `src/modules/organiser/p3/new/__tests__/serverDraft.gap.test.tsx`, or add to `serverDraft.last.test.tsx`). Run them on the unfixed code and confirm both fail.
3. Make the fix. Both tests pass. Fix older tests only where they assume the old behaviour, and say which.
4. Before the final push: `git diff --stat origin/main...HEAD` must list `useCreateSave.ts`. Commit with `git add` of exact paths.

## Done
`npx tsc --noEmit -p .` 0 errors in touched files; `npx vitest run src/modules/organiser/p3/new` green; `npm run check:mojibake` clean. Open the PR; if gh is not available, leave the filled PR body (Verified on real data block; docs/tests/logic only so no Phone QA section if no .tsx or .css path changed) in your last commit message. Last commit subject ends with the done signal from your ticket.
