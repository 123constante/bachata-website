# Gig Poster S5 Me fix2 handover (PR #2647, flag OFF)
Done: ink rule for `[data-testid="no-profile-way-out"] a/button > span > span` in posterMe.css (Sign out label was white on cream); vacuous `ratio >= 0` now `< 4.5`; new tests: ink rule exists, REAL NoProfileWayOut renders the Sign out label under a matched button > span > span.
Left: PR body edit (gh pr edit is refused here, no gh api) -- owner/planner to paste the body below. Browser walk not run.
tsc run on ec4312c: 0 errors in branch files.

## PR body
## Verified on real data
- Shapes surveyed: Me shapes complete, sixtyPct, hidden, paused, noPhoto plus loading, error, no-profile, account-link idle/linked/failed; fix1 = poster restyle of account-link panel, photo box, Try again, way-out card; fix2 = ink colour for way-out labels (Sign out was white on cream). Teaser Settings list is restyled in the poster look too.
- Checks run: npx vitest run src/modules/dancer-app/screens/me -> 1 file, 24 tests passed; tsc no errors in posterMe files; check:mojibake clean.
- NOT verified: browser walk (planner runs it).
## Phone QA
- Sizes checked: 390x844 not walked.
- Walked: none.
- Not verified: browser walk (planner runs it).
