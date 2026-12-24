## Summary
Raffle screens tell dancers the truth: enter once, in for every night until you win.
- A number WhatsApp cannot reach, entered again (`already_in` + `wa_failed: true`), shows the "cannot reach" form with the number kept, not "You're in!". `wa_failed` false or absent: "You're in!" as today.
- "Joined" is saved on the phone only once WhatsApp is verified, sent but unconfirmed, or skipped, or for an already-in reply that did not fail. A failed reply clears it. Closing while confirming still counts them in.
- An "already won" reply no longer saves "in for every night" (not in the allowed list of brief item G).
- New /raffles footer, wifi limit and per-number limit texts, as in the brief.
- The entry sheet was 30px wider than a 320 screen (already on main). Fixed in the dialog.

**Merge order:** the admin PR (`claude/raffle-true-screens-db`) goes first. Until then the live server sends `rate_limited` for the per-number limit too, so that person would see the wifi text.

## Verified
See "Verified on real data" and "Phone QA".

## Not verified
See the "NOT verified" and "Not verified" lines below.

## CI steps run locally
| Job | Result |
| --- | --- |
| typecheck | `npm run typecheck` and `tsc -p .` pass, 0 errors. `check:rpc-typing` and `check:wallclock-brand` red, same links red on main, no file of this PR named |
| unit-tests | full run: 42437 pass, 17 fail in 5 files. 4 are live-database contract files (no access from the worker); `integrityCouldNotRun` fails the same 5 on clean main |
| dancer-area isolation, knip, mojibake, bom, integrity | pass |
| architecture-guard | `lint:architecture`, `check:images` (strict) and `check:p3-refusal-reasons` red with output identical to main; the other checks run pass |
| lint chain | 7 of 40 links red, the same 7 as clean main |
| perf-budget | build passes; its four checks do not pass here, on main either (no usable result) |
| e2e-smoke, phone-qa, seo-check, Lighthouse | not run locally, left to CI |

## Verified on real data
- Shapes surveyed: read-only counts of live raffle entries by WhatsApp status: 517 skipped, 37 verified, 27 pending, 13 failed, 1 sending. Also read the live join function: an already-in reply has no `wa_failed` yet, and both limits return `rate_limited`.
- Checks run: 24 new tests, the real dialog inside /raffles and the event tile, for failed, working, absent `wa_failed`, verified, unconfirmed, skipped, closed early, already won and no signal, with reload; 12 of them fail on the old dialog. Both limit texts pinned.
- NOT verified: the new server replies against a real server (the admin PR is not live), and a real WhatsApp send. Phones that already saved "joined" for one of the 13 failed numbers keep it until they enter again.

## Phone QA
- Sizes checked: 390x844 and 320x640, no sideways scroll on the page or inside the entry sheet.
- Walked: /raffles in Chromium with a faked server: footer, failed number, reload, wifi limit, number limit, already in, reload.
- Not verified: a real phone, and the event page tile in a browser (covered by unit tests only).
