## Summary
Tap Profile (or open /account): one loading screen, then the person's own home. The old "Your account" and "Finish your profile" pages no longer flash in between, and no dark page shows before the home.

- `redirectModel.profileTapStep` says what to draw (loading, failed, go, leave, stay). Where a person goes still comes only from `lib/accountRouting`.
- No dark flash: the homes are one `preloadableLazy` instance each (`lib/homeChunks.ts`), shared by the route table and `AllowedRedirect`, which waits for the code before the person moves on.
- Beyond the dark-flash brief's patch (all needed for its aim or its six situations):
  - An organiser is sent on by the account page itself, not by `AllowedRedirect`, so the patch alone still flashed. That page is now mounted only once the organiser code has arrived.
  - With `flags.signinHint` off an organiser passes through `/account/o`, a third lazy chunk; it is preloaded too.
  - While the home's code hangs, Try again after 15 s now reloads (before it did nothing).
- Tests changed: `p3/__tests__/flagOff.test.ts` follows the P3 lazy import into `lib/homeChunks.ts` (same guarantees: lazy only, behind the flag, exact list of imports). Earlier in this PR: tests that expected the old page while loading or after a failed read.
- Guard allow-list: `homeChunks.ts`, `lazyWithRetry.ts` and `flagOff.test.ts` added to the isolation list.

## Verified on real data
- Shapes surveyed: prod dancer_profiles, read-only counts. Not archived (321): complete 137, only the photo missing 45, only the dance role missing 49, empty stub 29, other partly filled 61. Archived: 71. Dancer-area allow-list: about 1 row (planner estimate).
- Checks run: unit tests 43541 passed, 17 failed (live-database contract files and integrityCouldNotRun, which fails on main here too); e2e profile-tap, dancer-home, header fit, dashboard switch and reachability 48 of 48; P3-on e2e 47 of 47 (before the organiser fix); tsc, knip, mojibake, isolation, chunk cycles, build pass.
- NOT verified: a real signed-in account; bundle budget, first-load requests and lazy-route CSS (red in this sandbox on main too); the production value of VITE_ENABLE_SIGNIN_HINT.

## Phone QA
- Sizes checked: 390x844 and 320x640.
- Walked: Profile tap to home for dancer and organiser with a watcher for the dark page (none seen, sign-in hint on and off; seen for both before the fix), no sideways overflow; e2e walks for account types, reload, gate refused, failed read then Try again, 15 second limit.
- Not verified: a real phone, a Vercel preview (claude/ branches build none), the poster-look dancer shell.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiCVNQhEaypcs5gKyE8
