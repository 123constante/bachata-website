# BRIEF S2.10: close hole G1 left by review 2977-r1 (early create, lost reply, emptied field)

Size: 2 files, 100 lines.
Branch: `claude/organiser-s2-10-early-create-lost-keys` (new, from main after PR #2977 merged). One PR, max 4 files, 200 lines. Saves logic only: no new screen, no new text. Switch `organiserDraftV2` stays OFF. Inventory: write INVENTORY.md and a coverage line (covered N of N) before code. Put it in `docs/INVENTORY-organiser-s2-10.md`.

## Source
Review `docs/review/2977-r1.md` on branch `origin/claude/review-2977-r1` (`git fetch origin claude/review-2977-r1` then `git show FETCH_HEAD:docs/review/2977-r1.md`). Read section G1 and nits N1, N2 first. File: `src/modules/organiser/p3/new/useCreateSave.ts` (main, after PR #2977).

## Fix G1
The early create (`earlyCreate`) does not add its payload keys to `createSentKeys`, and its lost-reply branch replaces `earlyKeys` with the keys of the current payload only. So when an early create lands with its reply lost and the read-back also fails, the keys it carried are forgotten, and a field the person then empties stays on the server.
Change: in `earlyCreate`, add `Object.keys(payload)` to `createSentKeys` before the send. In the lost-reply branch keep the union of `earlyKeys` and `createSentKeys` instead of replacing.
Cases to prove (the review's P1 and P2, both fail on main today). Switch ON, `earlyOn: true`. Person fills description (or price, ticket link, Venue, date) then the name; the early create carries it; reply lost and read-back fails; description emptied. P1: Save, second create refused, row found, partial card, Try again must send the description key as emptied. P2: change the name instead, second early create refused, row found, Save must send the description key as emptied.

## Also fix, only if it stays small
N1: a hide while a send is already going must not start the gap when that hide adds nothing queued. N2: a slow flush that sends nothing must not drop a second hide with new typing; queue it. Skip either one if it grows the diff past the limit, and say so in the hand-over.

## Do
1. `git fetch origin main`, create the branch from `origin/main`.
2. Write the tests first (add to `src/modules/organiser/p3/new/__tests__/serverDraft.gap.test.tsx`). Run them on the unfixed code and confirm they fail.
3. Make the fix. Tests pass. Fix older tests only where they assume the old behaviour, and say which.
4. Before the final push: `git diff --stat origin/main...HEAD` must list `useCreateSave.ts`. Commit with `git add` of exact paths.

## Done
`npx tsc --noEmit -p .` 0 errors in touched files; `npx vitest run src/modules/organiser/p3/new` green; `npm run check:mojibake` clean. Open the PR; if gh is not available, leave the filled PR body (Verified on real data block; logic and tests only, so no Phone QA section if no .tsx or .css path changed) in your last commit message. Last commit subject ends with the done signal from your ticket.
