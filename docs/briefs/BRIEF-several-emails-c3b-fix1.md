# Several emails C3b fix 1: review 3425-r1 findings 2-5

Size: 4 files, 200 lines
Design: none (db/docs/ci)

Repo 123constante/bachata-website. Branch: claude/several-emails-c3b
Fix-of: #3425
Read the review first: `git fetch origin claude/review-3425-r1 && git show FETCH_HEAD:docs/review/3425-r1.md`. Never run `gh api`. No new copy, no style change (mockup frozen; see docs/handover/several-emails-c3b-INVENTORY.md, keep its coverage count true). Finding 1 is fixed on the server, do not touch it.

## What main lacks
- extends: the "Done. One profile now." notice survives a sign-out and shows to the next person on the tab -- grep: releaseJoinedNotice
- extends: a join whose reply is lost after the dialog closed never settles the account swap -- grep: joinSigninEmail
- extends: an error inside the swap step leaves "Joining..." forever -- grep: swapAway

## Files
- `src/components/account/AddEmail.tsx`
- `src/components/account/SignInEmails.tsx`
- `src/lib/signinEmails.ts`
- `src/components/account/__tests__/SignInEmails.test.tsx`

## Task
1. Finding 2: clear the joined notice on auth SIGNED_OUT even when the page is already unmounted; claim it when the signed-in user id changes, not only on mount, so it does not show again on the next visit.
2. Finding 3: closed-dialog path: when kept is not me and the reply is `failed` or `code_required`, run the swap with signOutIfNone=false and set the notice if it swapped. With the dialog open keep today's handling.
3. Finding 4: catch errors in the swap step; on error sign out and show the swap-failed screen.
4. Finding 5: a refusal from the join itself (other than the cases already handled) previews again and routes by the same routing as the first preview. If the preview says can_join again, show the failed view.
5. One short test per case, run against the unfixed code first.

## Rules
Push to the same branch. Never merge or approve. Never --no-verify. Finish with a commit subject ending [worker-done <ticket>].
