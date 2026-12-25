## Summary
Tap Profile (or open /account): one loading screen, then the person's own home. The old "Your account" and "Finish your profile" pages no longer flash in between.

- `redirectModel.profileTapStep` says what to draw (loading, failed, go, leave, stay). Where a person goes still comes only from `lib/accountRouting`.
- States of the drawing covered: 6 of 6 (`docs/design/profile-tap/INVENTORY.md`).
- `src/pages/Account.tsx` is NOT changed, although the brief lists it: it is on the isolation check's protected list, and the wrapper now covers it with the loading screen while it redirects. `AnimatedRoutes.tsx` needed no change either.
- Existing tests that changed: those that expected the old page while loading or after a failed read, and those that expected `/account/dancer` from an event subdomain. `dancer-home.spec.ts` and `SurnameSwitchReachable` now say "gate refused", because a FAILED gate read shows Try again.

## Needs the orchestrator before merge
- `check:dancer-area-isolation` is RED: files the brief names (P3Routes, signedInHint, profileHomeShape, profile-loading, the prototype folder, INVENTORY) and three `src` tests are not in `scripts/dancer-area-isolation-allowlist.json`. The brief forbids editing `scripts/**`.
- `check:lazy-route-css` gains two names here: `r4` and `r4NightRefundLook`, the organiser styles that used to travel under the allowed name `R4Shell`. It is already red on main in this sandbox.

## Verified on real data
- Shapes surveyed: prod dancer_profiles, read-only counts. Not archived (321): complete 137, only the photo missing 45, only the dance role missing 49, empty stub 29, other partly filled 61. Archived: 71. Dancer-area allow-list: about 1 row (planner estimate).
- Checks run: see the table below; unit table for every account type, and a slow-network browser walk per account type.
- NOT verified: a real signed-in account on the preview; how many accounts have an open organiser request (that table was not found by name).

| Job / step | Result |
|---|---|
| Unit tests, full suite | first run: 4 files broken by this change, fixed and re-run green. 5 files still fail here: 4 live-database contract files (no database access) and `integrityCouldNotRun` (not re-run on main) |
| Unit tests, 261 affected files, final code | 1 failure under load (`OrganiserProfileEmpty`), green when re-run alone (21 of 21) |
| e2e profile-tap + dancer-home | 22 of 22; all 5 account-type walks fail on unfixed main |
| e2e with the organiser P3 area on | 14 of 14 (before the final gate fix) |
| e2e reachability, dashboard-switch, header fit | 26 of 26 (before the final gate fix) |
| e2e dancer-app photo spec, line 135 | fails here and on main |
| Built app, dancer-app-routing | 7 of 8; the same one fails on main |
| Chunk cycles, knip, mojibake | pass |
| tsc | 0 errors in branch files |
| Bundle budget, first-load requests, images, architecture lint | red here and on main; output differs only by the build path |
| Isolation, lazy-route CSS | red, see above |

## Phone QA
- Sizes checked: 390x844 and 320x640.
- Walked: Profile tap to home, then Back, for finished dancer, unfinished dancer, photo only, organiser and open request; reload of /account; gate refused; failed read then Try again; 15 second limit; tabs on the loading screen; no sideways overflow at 320 for all three shapes, loading and failed.
- Not verified: a real phone, the Vercel preview, and the poster-look dancer shell (the walk used the default look).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiCVpBi9zKc8zZTvV4L
