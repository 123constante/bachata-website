# Handover: several emails, before switch-on A (dt_cf56b6d78934)

Brief: `brief/several-emails-before-on-a:docs/briefs/BRIEF-several-emails-before-on-a.md`
(blob f7d772f6). Branch `claude/several-emails-before-on-a`, base origin/main 767985d.
No PR opened (brief: the bot opens it). Everything stays behind VITE_ENABLE_SEVERAL_EMAILS.

## What changed, per item
1. `src/components/account/SignInEmails.tsx`
   - Remove: `busy` / `inFlight` clear BEFORE `invalidateQueries` is awaited.
   - First load failure: the error card now also shows the existing "Change main email"
     link (same element, same testid) and opens ChangeMain, so the pending state is reachable.
     No new control or wording; the add-load error line shows there too if ChangeMain's chunk
     fails. In that state ChangeMain gets `added=[]` (list unknown), so its local
     "already added" check cannot fire; the server still decides.
   - Remove sheet text: `break-all`. Rows still truncate.
   - `AddBoundary.componentDidCatch(error)` calls `reportClientErrorLazy(error)`.
   - "Change main email" clears `addFailed`.
   - Stale `fallback` prop comment fixed.
2. `DeleteEmailsNote.tsx`: empty masks (no `user.email`) are dropped, so the line never starts
   with " and ". Heading/both/all wording unchanged.
3. `AddEmail.tsx`: new `swapAwayWithNotice()` sets the joined notice BEFORE `swapAway(false)` and
   `releaseJoinedNotice(true)` if no swap happened; used at all three lost-reply call sites.
   (`swapAway` never rejects: its body is try/catch, so the release always runs.)
4. `accountSwap.ts`: `forgetSettledSwaps` bumps a `signOuts` counter; `run` captures it before the
   ask and skips `settled.add` on `joined:false` if it moved.
5. New test `src/components/account/__tests__/severalEmailsBeforeOnA.test.tsx` (11 tests).
   Run against the UNFIXED code: 8 bug tests FAILED (all of items 1a-1e, 2, 3, 4), 3 control
   tests passed. After the fix: 11/11 pass.

## Skipped
- Nothing skipped. The stale-comment item has no test (comment only).

## Checks
- vitest: `src/components/account/__tests__/` + `accountSwap*.test.tsx`: 9 files, 212 tests pass.
- tsc run on the branch head: 0 errors in branch files (0 errors repo-wide).
- eslint on the 5 touched files: clean. `npm run check:mojibake`: clean.
- /code-review (low, one round): 1 finding (notice stuck if swapAway rejects) - no change needed,
  swapAway cannot reject. The review hook wrote no `.claude/.review-stamp.json` in this cloud run.

## Not verified
- No 390x844 browser walk: Account settings needs a signed-in session and the switch ON;
  no test account is available to this worker.
- No real-data shape survey (no new data reads; same RPCs as before).
- Full `npm run lint` chain / `pre-ship` not run; CI jobs not checked (no gh access by rule).
