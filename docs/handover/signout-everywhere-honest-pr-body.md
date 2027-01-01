## Summary
"Sign out of all devices" reported plain success when the server refused the revoke (401/403/404), so other devices could stay signed in unnoticed. An expired access token gets exactly that answer.

- `everywhere` + 401/403/404: get a fresh token once, retry the revoke once. Only a successful revoke is "signed-out"; anything else is "signed-out-locally".
- `everywhere` with no access token in hand: "signed-out-locally".
- All of it stays inside the existing 3 s cap; nothing new is sent after the cap.
- Ordinary sign-out: same outcome, no refresh.

Decisions worth a look:
- `getSession()` runs before `refreshSession()`. For an expired session `getSession()` already refreshes, and `refreshSession()` alone would refresh twice; if the second failed, the good token was lost (found in review, reproduced by a test).
- A refused refresh makes supabase-js emit SIGNED_OUT at once. That event is held until step 4, which emits it again, so `user` does not turn null before the leave step (audit H10).
- A refresh that returns another person's session is never used for the retry.

Callers (brief item 6, not edited):
- `AccountSettings.tsx` "Sign out of all devices" does warn on "signed-out-locally".
- `AccountSettings.tsx` account delete also uses `everywhere`: an unrecoverable 401/403/404 now shows its existing "other devices" note. If the delete itself already ended the sessions, that note is over-cautious.
- dancer-app Options (`SignOutConfirm.tsx`) does NOT warn on "signed-out-locally". It only does the ordinary sign-out, which never returns it, so nothing is missing today.

Size: over the brief's 120 lines (about 27 added in `useAuth.tsx`, 157 in the new test file), plus this handover file.

## Build rules
1. Saves: n/a. 2. Merge/erase/date: n/a. 6. Typed input: n/a. 7. Guards: n/a.
3. Loading/error/offline: `all devices, ...` table (throw, 500, no answer, for the revoke, refresh and retry).
4. Data shapes: `no session`, expired session (`refresh %s: at the leave step`), another person's session.
5. Callers: listed above; the old 401/403/404 comment is corrected.

## CI steps run locally
| Job | Result |
|---|---|
| unit tests (full, London) | 49,752 passed, 17 failed; the same 17 fail on clean main in this sandbox: 12 need the live database, 5 (`integrityCouldNotRun`) pass once the sandbox's NODE_PATH is unset. Ran before the final review fix; the sign-out file was re-run after it, 31/31 |
| typecheck (`tsc -p tsconfig.app.json`) | 0 errors |
| knip, dancer-area isolation, mojibake, integrity, bom, workflow masking, no-preview prefixes | pass |
| legacy tables/RPCs, onboarding doors, image widths, plan hygiene, artifact policy, p3 specs, entry point, going RPCs | pass |
| build, chunk cycles | pass |
| p3-refusal-reasons, lint:architecture, rpc-typing, wallclock-brand, images (strict), bundle-budget, first-load-requests, lazy-route-css | fail identically on clean main in this sandbox |
| workflow notification lint | fails on `seo-recheck-2026-12-25.yml`, not touched here |
| eslint on both files | 0 errors |

## Verified on real data
- Shapes surveyed: read-only counts on prod: 293 people with sessions (227 with one, 58 with 2 to 5, 8 with more than 5, 0 anonymous); 291 have at least one session not refreshed in the last hour, so an expired token is the normal case
- Checks run: 31 tests on the real supabase-js client with a fake network; 15 of the first 30 failed on the unfixed code; removing the SIGNED_OUT hold, the person check or the time-limit guard each turns a test red; independent review, its findings fixed
- NOT verified: a real revoke against production auth with two real devices; the live-database contract tests (no key here)

## Phone QA
- Sizes checked: 390x844 and 360x640
- Walked: Account settings, Sign out of all devices, confirm. 401 then refresh then revoked: lands on the city page, no warning. 401 then refresh refused: lands there with the "Other devices may still be signed in" message. Neither passed through /auth, and no session was left in storage
- Not verified: a real phone; 320 px wide (no layout change); the full phone suite (only account-crumbs, 4 passed); the other e2e suites

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiBWDUQSN5pykrvz3gX
