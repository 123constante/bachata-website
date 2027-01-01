# Handover: profile reminder stop page (dt_31738ae306c6)

Code: PR #3986, commit c0067e5, merged as f607f6f on 2027-01-01 05:11 UTC, before the browser suites had finished.
The PR body still had TO FILL lines and this worker could not edit it (`gh pr` is refused, `gh api` is barred by
the task). The text below can be pasted into it.

Left to do: open `/stop-profile-reminders?t=test` on the live site on a phone before the email is sent.
Pressing the button with an unknown token changes no row and shows "Stopped".

## Verified on real data
- Shapes surveyed: production read-only: profile_chase_stop_v1(p_token text) exists, security definer, anon may execute, always answers {ok:true}. Token shapes (missing, empty, spaces, encoded +) are covered by tests.
- Checks run: 16 new unit tests; tsc run on c0067e5: 0 errors; full unit suite; knip; dancer-area isolation; mojibake; integrity; build; architecture, typecheck and perf steps; e2e smoke, P3, build smoke and phone suites. Failures match main (table below).
- NOT verified: the live site and the Vercel preview (blocked from this sandbox); a real email link; no independent review by a second agent.

## Phone QA
- Sizes checked: 390x844 and 320x640
- Walked: local dev server, fake database: ask, no signal, press again, sending (button disabled), Stopped, reload, no token. No sideways overflow; noindex present.
- Not verified: a real phone, the live site.

## CI jobs, run locally

| Job or step | Result |
|---|---|
| Unit tests | 49702 passed, 17 failed in 5 files; the same 17 on main |
| architecture-guard: integrity, legacy, image widths, artifact policy, P3 specs, plan hygiene, mojibake, entry-point, going RPCs | pass |
| architecture-guard: onboarding write doors, P3 refusal reasons (cannot run), lint:architecture, images | fail, same on main |
| typecheck: rpc-typing, wallclock-brand | fail, same on main |
| knip, dancer-area isolation, hook lint, BOM | pass |
| CI wall-clock budget | cannot measure locally (no GITHUB_REPOSITORY) |
| perf: self-tests, chunk cycles, build | pass |
| perf: bundle budget, first-load requests, lazy route CSS | fail, same output on main |
| Lighthouse, document weight | not run (need a preview) |
| e2e smoke | 149 passed, 6 failed; same 6 on main |
| e2e P3 | 135 passed, 26 failed; same 26 on main |
| production-build smoke | 38 passed, 37 failed; same 37 on main |
| phone suite | 277 passed, 111 failed; same 111 on main |

"Same on main" for browser suites: the failing tests were rerun on main (b208983) in this sandbox and the names
match. Some of these may be the sandbox (blocked map and flag hosts) and not real failures on GitHub.

## Build rules

1 "a double tap calls once and the button waits", "a late failure from the first try does not disturb the second".
2 n/a. 3 failure table and "stalled connection". 4 the three no-token cases. 5 grep for stop-photo-emails: every
registration copied. 6 "opening and reloading ask the question" (nothing is typed). 7 n/a.
