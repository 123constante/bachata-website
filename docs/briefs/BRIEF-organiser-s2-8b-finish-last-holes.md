# BRIEF S2.8b: finish S2.8 (the code fix never reached the branch)

Size: 3 files, 200 lines.
Branch: `claude/organiser-s2-8-draft-sync-last-holes` (already exists, PR #2976). Push on it. One PR, max 5 files, 250 lines. Saves logic only: no new screen, no new text. Switch `organiserDraftV2` stays OFF. Inventory: write INVENTORY.md and a coverage line (covered N of N) before code. The file `docs/INVENTORY-organiser-s2-8.md` already exists on the branch (covered 4 of 4); keep it and only fix it if it is wrong.

## What went wrong
The first S2.8 worker committed only `docs/INVENTORY-organiser-s2-8.md` and `src/modules/organiser/p3/new/__tests__/serverDraft.last.test.tsx`. The change to `src/modules/organiser/p3/new/useCreateSave.ts` and the old-test edits (`serverDraft.holes.test.tsx`, `review1.test.tsx`) are NOT on the branch, so the 7 new tests fail. The branch head commit message holds the intended PR body and describes the fix.

## Do
1. `git fetch origin main claude/organiser-s2-8-draft-sync-last-holes` and work on the branch. Read the original brief: `git fetch origin brief/organiser-s2-8-draft-sync-last-holes` then `git show FETCH_HEAD:docs/briefs/BRIEF-organiser-s2-8-draft-sync-last-holes.md`. Fixes B1, B2, N1, N3 in `useCreateSave.ts` are exactly as written there.
2. Run `npx vitest run src/modules/organiser/p3/new/__tests__/serverDraft.last.test.tsx` first: confirm the 7 tests fail on the unfixed file.
3. Make the fix in `useCreateSave.ts`. Make the 7 tests pass. Edit `serverDraft.holes.test.tsx` and `review1.test.tsx` only where they assume the old 10 s gap or the old order (B1 fields write before the sessions).
4. Before the final push run `git diff --stat origin/main...HEAD` and confirm `useCreateSave.ts` is in it. Commit with `git add` of the exact paths, then check `git status` is clean of source files.

## Done
`npx tsc --noEmit -p .` 0 errors in touched files; `npx vitest run src/modules/organiser/p3/new` green; `npm run check:mojibake` clean. PR #2976 body: keep the body from the earlier commit message, fix file count and line count to the real diff. Leave the filled body in your last commit message (no gh available). Last commit subject ends with the done signal from your ticket.
