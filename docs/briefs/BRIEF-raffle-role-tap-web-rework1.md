# Brief: raffle role tap, REWORK 1 (PR #2868 review fixes)

Size: 2 files, 60 lines (one component, its test)

Repo: 123constante/bachata-website. Continue branch `claude/raffle-role-tap-web` (PR #2868, head 6e10149). Independent review r1 = BLOCK on item 1. Fix these, change nothing else, flag stays OFF.

## Do
1. BLOCK: in `src/modules/event-page/bento/modals/RaffleEntryDialog.tsx` (~line 75) the save treats only `res?.error` as failure. The RPC can answer `{ok:false, reason:'phone_invalid'|'session_required'|'invalid_role'}` with no error: that must count as a FAILURE too (keep the button selected, show `Could not save that. Tap again.`, never show `Saved`). `{ok:true}` stays success. Add a test for `{ok:false, reason:'phone_invalid'}` showing the retry line and no `Saved`.
2. Nit: ignore a late reply from an older tap (keep a counter/ref of the latest tap; only the latest reply may change the saved/error state). Add a test: tap Leader (slow), tap Follower (fast): result shows Follower saved; the slow Leader reply changes nothing.
3. Nit: the new block's title and unselected button text use `#F5EBDD`: use `#FBF4EA` (mockup foreground). Leave the error line colour as the site's existing error colour if one exists, else `#F28B82` is fine.

## Rules
Run only the touched test file. Push, add `[worker-done <ticket>]` to the final commit subject, update the PR body Verified block, stop after the push and report.
