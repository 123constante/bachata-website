# Fix round 4: dancer-fix-back-to-me (PR website#2851, flag dancerBackToMe, off)

Branch `dancer-fix-back-to-me` (has the work; push to it). Read this brief with `git fetch origin brief/dancer-fix-back-to-me && git show FETCH_HEAD:docs/briefs/dancer-fix-back-to-me-r4.md`. Never run `gh api`.

Review of head 52e0bdf1b FAILED on one flag-OFF regression. Fix only this. Max 3 files.

Size: 3 files, 50 lines

## Finding 1 (blocking)
`src/pages/AccountSettings.tsx:575` calls `useShowsBackToMe()` unconditionally. The hook query in `src/components/account/BackToMe.tsx:17` runs whenever someone is signed in (`enabled: Boolean(user?.id)`). With the flag OFF, every signed-in visit to `/account/settings` and `/account/settings/delete` makes an extra `organiser_home_v1` RPC call that main does not make, and the static import pulls `selfServeApi` into the Settings chunk. Flag OFF must be byte-for-byte the same as main.

Fix: gate the query with the flag (`enabled: flags.dancerBackToMe && Boolean(user?.id)`), so flag off makes no call. If the static import still adds the selfServeApi chunk to Settings, move just the hook into a small file or lazy-load as `GlobalLayout` and `AreaFrame` already do.

Add a flag-OFF test: render Settings (and one other of the five pages) signed in with the flag off; assert the organiser fetcher is never called and the old back controls render unchanged.

## Done when
- Tests pass: run only the touched test files plus `backToMeFlagOn.test.tsx`.
- Handover in the PR: one line on what changed.
- Commit message ends with `[worker-done dt_<your ticket>]`. Push early, to branch `dancer-fix-back-to-me`.
