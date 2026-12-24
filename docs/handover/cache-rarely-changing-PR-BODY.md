## Summary
- **Personal data goes when the signed-in person changes.** When a session expires, is signed out in another tab, or swaps to another account, every query that is not on a named public list is dropped, and the first person's stored email, name, city and "skip finish profile" are cleared. The sign-in token and anything a sign-in under way has stored are kept. Public pages keep their data.
- **User id added to query keys:** my-roles, my-role-intent, my-role-details, my-lineup-appearances, my-profile-progress, my-teach-requests, series-workspace, date-detail.
- **Settled answers are kept 5 minutes:** a finished profile, and the organiser page list on the account screens (still 60 s with no page or an open request).
- **Fewer reads on page load:** a published event asks nothing about edit rights, and the browser no longer repeats the city check the server has just made.

No screen looks or reads differently. No flag: undo is reverting this PR.

## Left out: needs a decision
`check:dancer-area-isolation` (required) fails any PR that changes `src/modules/dancer-app/**` together with other app files, and the brief asks for both. The dancer-app half is written, tested and saved as `docs/handover/cache-rarely-changing-dancer-app.patch`, to go in its own PR after this one: the 5-minute dancer-area answer, `AllowedRedirect` and `NoProfileWayOut`, and the user id in profile-match-candidates and party-unread. Clearing on a person change already covers those keys.

## Choices to check
- Unsaved drafts stay when a session simply ends, so an expiry does not lose typing. They go when a different account is signed in.
- `app/root.tsx` is an extra file: the home route can hydrate after the city check has already run, so root passes the server's answer down.
- Test mocks and fixtures changed only because `myRolesQueryKey` and the other key helpers now take a user id. No assertion was loosened.
- Invalidations that used a bare root (for example `['my-roles']`) still do: that refreshes every id.

## Verified on real data
- Shapes surveyed: read-only counts on prod. 807 series: 80 live, 6 draft, 2 paused, 42 ended, 677 archived, across one-off, recurring, course and festival. 320 cities (2 active), every slug lower case. `event_permissions` and `signup_access_requests` are empty today.
- Checks run: new tests for the five brief cases, run against main first (13 of 22 failed there; the rest guard behaviour that must not change). Type check with 0 errors, build, knip, mojibake, integrity, isolation. Browser walk with live public reads. One review round, no findings.
- NOT verified: the preview deployment (the sandbox cannot reach Vercel); a real signed-in account (the walk used a made-up session with writes blocked); a real token expiry. The browser smoke suite: 117 pass, 23 fail here and the same 23 fail on main; the P3 walk suite was not run. In this sandbox the unit tests that need the live database or a temp repo (17 in 5 files) fail the same way on main. The chunk-cycle, bundle-budget, lazy-css, images, rpc-typing, wallclock and architecture checks are also red here with the same findings as main, so CI is the judge of those. first-load-requests could not measure here.

## Phone QA
- Sizes checked: 390x844 and 320x844, nothing spills sideways
- Walked: London home, a live festival page signed out and signed in, then a sign-out from another tab with that page open (title never left the screen, stored email gone), a draft link signed out ("Page not found", as before). No city check and no permission read was sent.
- Not verified: a real phone, the organiser and account screens in a browser (covered by unit tests only)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiBBAzZpMuHxVvAhNJa
