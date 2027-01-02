<!-- Paste into PR #4039. Title: feat(sign-up): one basics step, "Not now" for members, country last and optional -->

## Summary
- One basics step for every way in (sign-up, buyer under a ticket, member with gaps, /finish-profile, teacher journey), as in the approved drawing `prototype/signup-basics/`.
- Members get "Not now" on every question. A new sign-up and a buyer do not.
- The country is asked last, can be skipped, and is never asked of somebody who finished before. Works with the old and the new server list.
- The counter counts required questions only. "Not dancing yet" is no longer offered. WhatsApp is saved as shown on the page (teacher, DJ, organiser only).

### Fixed in this job, each found by a test or the browser walk
- The going line never showed when nothing optional was left: that last screen said "Continue". It now says "Back to the event", with the going line after a saved tap.
- The counter sat hidden under the "Not now" button. It now stands beside it.

### Tests changed because the behaviour they pinned was replaced
| Tests | Was pinned | Now |
|---|---|---|
| tests/client/onboardingPoster*, creamSignup, moreBeforeLeaving, questionCounters, signupFixes, posterOrganiserFirst, joinChunkFails | country first after the photo, "n of 7" | country saved in the made-up profile, or asked last; "n of 6" |
| questionOrder.table, HoldForMoreQuestions, myTicketsPagePoster | the country counted as left | not counted; two new rows for the old server list |
| MoreQuestionsFlow | country as a must, the WhatsApp switch, "I don't dance yet" | separate country tests; typed number kept; not offered |
| TeacherDancerJourney, WinnerFlow | "n of 9", "I don't dance yet" | "n of 7", country "Optional"; not offered |
| questionDoors, TicketsScreen.poster | "n things left" under a ticket | "Your ticket is ready" with the number of questions |
| onboardingBuyerName | "Your first name is enough." | the approved line, "at least 3 letters" |
| e2e shortJoinWalk | country fifth of seven | country last, skipped after a reload; also at 1280x800 |

### For the reviewer to decide
- **`check:dancer-area-isolation` is red.** It names the 4 `prototype/signup-basics/` files and `teacher-way-in/views/JoinQuestions.tsx`. Its allow-list is in `scripts/**`, which the brief forbids touching, and its header says adding a seam is the orchestrator's decision.
- The country is its own constant, not in `EXTRAS` (accepted in the brief).
- The PR is over the brief's size (15 files, 900 lines): most of the extra files are tests that pinned the old order.
- The raffle winner flow shares the year choices, so it loses "I don't dance yet" too.
- A teacher on the old server list who skips the country is asked again on the next visit from another device or a cleared browser, until the SQL job drops the country from that list.

## Six situations
| Situation | Covered by |
|---|---|
| Signed out | No routing changed here. No new test |
| No signal | signupBasics "no signal"; e2e "no signal" (pick kept, Try again) |
| Reload or Back | signupBasics "a reload on it", "Back from the year"; e2e reload on the country |
| Second save | signupBasics double tap; MoreQuestionsFlow "two taps send one save". Two tabs: not tested |
| Account type | The server's list decides; signupBasics and TeacherDancerJourney check what WhatsApp saves |
| Off or not loaded | signupBasics old and new server list; creamSignup "the page does not load" |

## Verified on real data
- Shapes surveyed: read-only counts from 2027-01-02, taken in the job before this one and not repeated. By missing list: nothing 83; photo + country + year + partner 42; all seven 25; country + partner 23; partner only 23; year + partner 20; country only 10; country + year + partner 7; photo + country 6. `not_dancing_yet` true: 0.
- Checks run: unit tests for those shapes on both server lists, plus the CI table below. The new and changed tests were also run on main's code: 33 of 164 fail there. The ones that pass on main guard behaviour that must stay.
- NOT verified: no real account was walked. The SQL job that drops the country from the server list is not live, so the new list was only tested with made-up answers.

## Phone QA
- Sizes checked: 390x844, 320x568, 1280x800
- Walked: the real app in Chromium with a made-up server: name to "You're in", the country skipped after a reload, phone Back, only-missing questions as a member, failed list, failed save. No sideways spill at any size.
- Not verified: a real phone; the teacher journey, /finish-profile and the ticket page in a browser (unit tests only); a side-by-side with the built drawing.

## CI jobs, run by hand (the git hooks do not run in this container)
| Job | Step | Result |
|---|---|---|
| typecheck | `tsc --noEmit -p .` | pass |
| unit-tests | `vitest run` | 17 fail: 12 need the live database, 5 in `integrityCouldNotRun` come from this container. The same 17 fail on main. The last full run was before the one-line counter CSS fix; after it, all 6,718 tests in the sign-up, teacher, raffle and tests/client folders pass |
| knip-guard | `check-knip` and its self-test | pass |
| unit-tests | `check:dancer-area-isolation` | **RED, from this PR** (see "For the reviewer to decide") |
| architecture-guard | `check:integrity`, `check:mojibake`, `check:legacy-tables`, `check:legacy-program-rpcs`, `check:plan-hygiene:self-test` | pass |
| architecture-guard | `lint:architecture` (53), `check:images` strict (30) | red, same count on main |
| lint chain | `check:no-social-word`, `check:rpc-typing`, `check:years-dancing-formatter` and its self-test, `check:wallclock-brand`, `check:journey-grid` | red, same output on main |
| perf-budget | `npm run build`, `check:chunk-cycles` | pass |
| perf-budget | `check:bundle-budget`, `check:lazy-route-css` | red, same output on main in this container |
| perf-budget | `check:first-load-requests`, `check:doc-weight`, `check:lighthouse` | NOT measured: the first two could not run here, the third was not tried |
| e2e-smoke | 8 dancer specs of `test:e2e` | 80 pass, 7 skipped |
| e2e-smoke | 4 specs of `test:e2e:p3`, CI's switches on | 33 pass, 4 fail in `walk-p3-w4b-onboarding` ("no dancer row", "has a page"); the same 4 fail on main |
| e2e-smoke | the other specs of both lists | NOT run here |
| not in CI | `shortJoinWalk`, needs VITE_ENABLE_DANCER_SIGNUP_POSTER=true | 6 pass. CI never turns that switch on, so it skips there |
