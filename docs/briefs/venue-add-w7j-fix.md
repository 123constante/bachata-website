# Brief W7j-fix (website): venue add: no double create after a timed-out "different place" save

Repo 123constante/bachata-website. SAME branch as the open PR #2543: `feat/venue-add-save-timeout` (push new commits on top; do NOT open a new PR, do NOT rebase/force-push). Everything stays behind `VITE_ENABLE_VENUE_ADD` (default OFF).

Size: 3 files, 150 lines (`src/modules/organiser/shared/venueAdd.ts`, `src/modules/organiser/shared/VenueAddSheet.tsx`, `src/modules/organiser/shared/__tests__/venueAdd.test.tsx`).

Owner approved ("build this", 2026-11-28; mockup v2 https://claude.ai/artifact/JUNjaPaSYWgPq5rCEjsxmJ). Source: independent review of #2543, BLOCK: `docs/review/2543-r1.md` on branch `claude/review-2543-r1` (read it first).

## Fix
1. BLOCK (review finding 1). On the nearby card, "No, it's a different place" calls `save(true)` which sends `confirm_new: true`, and the server then skips its nearby check (admin migration 20261128134038). If that call times out (or throws a network error) on the phone but commits on the server, a second tap sends `confirm_new: true` again and creates a SECOND venue at the same pin.
   Fix in `VenueAddSheet.tsx`: keep a ref (e.g. `confirmNewUncertain`) set to true when a `save(true)` ends in a timeout or network/thrown error (not when the server answers with a clear error such as validation). While it is true, the next save sends `confirmNew = false`, so the server's nearby check runs and finds the organiser's own new venue (shown as "Is it <name>?"). Reset the ref after any clear server answer (ok / nearby / validation error). Distinguishing "uncertain" vs "clear" errors: give `createVenue`'s error result a flag (e.g. `{ kind: 'error', message, uncertain: true }` for timeout and thrown/network errors) in `venueAdd.ts`; do not change the RPC payload shape otherwise.
2. MINOR (finding 2). `SAVE_TIMEOUT_COPY` says "tap Save again", but the nearby card has no Save button. Change it to neutral copy: `Saving is taking too long. Check your signal and try again.` Update existing test expectations.
3. Tests (`venueAdd.test.tsx`, fake timers):
   a. Nearby card shown -> tap "No, it's a different place" -> RPC hangs -> after 20 s error shows on the card, typed name kept -> tap again -> the SECOND RPC call has NO `confirm_new` (assert `rpc.mock.calls[n][1].p.confirm_new` is undefined).
   b. Nearby card -> `save(true)` returns a clear server error (validation) -> tap again -> second call still has `confirm_new: true`.
   Run test a against the current branch head first (must fail) and say so in the PR body.
4. Update the PR #2543 body: remove/correct the claim "a second Save is safe" so it explains both paths; keep the "Verified on real data" block and honest "Not verified".

## Leave (do NOT fix; I record them as open problems)
Review nits 3 (photo dropped on "Yes, use that one" after a late success), 4 (orphan upload after a photo timeout), 5, 6.

## Rules
- Run locally every CI step that applies (`npm run test:unit`, `npm run lint`, typecheck, build).
- Max 5 files / 400 lines. Touch no other file. HTML entities in JSX text, no raw Unicode punctuation (JS string escapes are fine). Explicit px for tap targets.
