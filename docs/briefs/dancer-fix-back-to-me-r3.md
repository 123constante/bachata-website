# Fix round 3: dancer-fix-back-to-me (PR website#2851, flag dancerBackToMe, off)

Branch `dancer-fix-back-to-me` (already has the work; push your commits to it). Read this brief with `git fetch origin brief/dancer-fix-back-to-me && git show FETCH_HEAD:docs/briefs/dancer-fix-back-to-me-r3.md`. Never run `gh api`.

The independent review of head 54c2e8f8b FAILED on one flag-on regression. Fix only this. Max 3 files.

Size: 3 files, 60 lines

## Finding 1 (blocking)
`src/pages/AccountSettings.tsx` around line 581: `fromApp && !flags.dancerBackToMe` hides "Back to Options" for everyone when the flag is on. A person with BOTH a dancer and an organiser profile opens Settings from the app (`/account/settings?from=app`). `BackToMe` then renders nothing, because Settings passes no `backHref`, so they lose "Back to Options" and see only the breadcrumbs. Nobody may lose a back control.

Fix: hide "Back to Options" only when the Back to Me link actually renders for that person (the same condition `BackToMe` uses), otherwise keep "Back to Options". Flag OFF must stay byte-for-byte the same as main.

Add a flag-on render test: dual-role person on `/account/settings?from=app` shows a back control (either Back to Me or Back to Options, never neither). Also assert a dancer-only person sees Back to Me and not Back to Options.

## Nit (fix in the same push)
`src/components/account/BackToMe.tsx` line 16: a bare `useLocation();` call does nothing. Remove it (and the import if unused).

## Done when
- Tests pass: run only the touched test files plus `backToMeFlagOn.test.tsx`.
- Handover in the PR: say in one line what changed.
- Commit message ends with `[worker-done dt_<your ticket>]`. Push early, push to branch `dancer-fix-back-to-me`.
