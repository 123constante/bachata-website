Title: feat(signup): ask the missing questions at sign-in

## Summary
- After a real sign-in, a member with the four basics done and a must or a not-yet-skipped optional question left goes through the questions, then on to where they were going. Asked once per sign-in. A first sign-in with the basics done gets the same.
- Never interrupted (basics done): tickets, doors, raffle win / claim, invites, claim links, organiser, teacher and DJ pages, admin, the reminder email, ticket checkout. An organiser account going nowhere in particular opens its organiser home first. A teacher whose journey is due is left to that journey.
- Bring-back (basics missing): same door and "Not now", then the musts and the optional ones, for older accounts too. An account older than 24h is asked only what is missing, so answered styles and years are not shown again. Only the photo missing: the photo screen, then the rest.
- "Start" / "Finish" with a failed or slow read: an error with "Try again" and Back. The sign-in ask and step 9 still carry on silently.
- Home: the line beside "Finish" names the question "Finish" opens first (one shared read). Pending or failed read: today's line.
- No new switch, no database change. `dancerSignupPoster` off = unchanged.

## Choices to check
- Basics missing and heading to My tickets: still asked, as today (brief item 3 keeps the bring-back, and an existing test pins it). Members with the basics done are never stopped there.
- There is no password reset page or route on the site (sign-in is by code), so there was no such destination to test.
- `resumeOnSignIn` off: the new ask for members with the basics done still works; the bring-back stays off.

## Tests
- `AuthCallback.resume.test.tsx`: 33 destinations x musts only / optional only / nothing / failed read; basics missing is the existing table. Existing expectations are unchanged.
- `questionDoors.test.tsx`, `moreBeforeLeaving.test.tsx`, `questionOrder.table.test.ts`: Home line, error and retry, failed save, older-account bring-back, step 9 ending.

## Verified on real data
- Shapes surveyed: production, read-only counts, 257 accounts joined to a dancer profile. Basics done 167: 138 with musts left, 29 with optional questions only. Only the photo missing 48, all with musts left. Other basics missing 42. Nobody had nothing left.
- Checks run: table tests for those shapes; typecheck clean; full unit run 46803 passed, 17 failed in 5 files that fail the same way (17) on main in this sandbox (live-database contract tests and integrityCouldNotRun); knip, dancer-area isolation, mojibake, integrity, legacy guards, chunk cycles and build pass.
- NOT verified: a real sign-in against production. After the full unit run, one error screen was restyled and only its own test file was run again. Not measured: bundle budget and first-load requests (the checks cannot run here, same on main). Red and byte-identical on main here: 7 lint links (one timed out), check:lazy-route-css. check:images strict is also red on main with the same output. No separate /code-review round, only a self-review.

## Phone QA
- Sizes checked: 390x844 and 320x640
- Walked: production build with a fake server and prod-shaped data: sign-in to musts, reload, optional, failed save keeps the text, Skip the rest, on to /parties, Back does not re-open the callback; My tickets not interrupted; failed read goes on; bring-back with "Not now"; Home line; Finish with a failed read, Try again and Back. Nothing spills sideways.
- Not verified: a real phone; the photo upload step inside the walk; the event-subdomain return (unit test only).

Preview URL: none. claude/* branches get no Vercel deployment by design (perf-budget.yml).
