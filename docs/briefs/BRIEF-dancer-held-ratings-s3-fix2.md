# BRIEF: held ratings must stop after sign-out (fix 2 on PR #2933)

Brief-version: 2
Size: 2 files, 50 lines
Repo: bachata-website. Work on the existing branch `claude/dancer-held-ratings-s3` (head 0161a209a). Do not merge or
approve. Stop after the push and report. Switch stays default OFF. No wording or screen change.

## What main lacks
- extends: a send run keeps going after the app's own sign-out, which unmounts the shell first. -- #2933

## Files
1. `src/modules/dancer-app/screens/nights/heldRatings.ts`
2. `src/modules/dancer-app/screens/__tests__/dancerRateS3.test.tsx`

## Finding (second review, B1, N6, N7; branch claude/review-2933-r2)
`latestUserId` is only written while the shell renders. Dancer sign-out navigates to `/` (unmount) before the user is
cleared, so the ref stays on person A and A's remaining entries go out under whoever signs in next.

## Change
Before EVERY send, both must hold, otherwise do not send:
1. the Supabase client's live session (`supabase.auth.getSession()`) belongs to the run's user; if not, stop the run;
2. that exact entry (same series and `at`) is still in storage for this user; sign-out clears storage, so a stale run
   left over from before a sign-out and sign-in of the same person sends nothing older.
A failing session read stops the run and removes nothing. No unmount cleanup (it would break StrictMode).

## Tests (each must fail if the line it guards is removed)
- Shell unmounted, another person signed in, pending send released: nothing more is sent.
- Shell unmounted, storage cleared, same person signed in again, pending send released: nothing more is sent.
- StrictMode: seed the profile as complete BEFORE the render so the double mount reaches the send; one call per entry.

## Checks
The touched test file, `npm run typecheck` (no new errors against main), `npm run check:mojibake`.
