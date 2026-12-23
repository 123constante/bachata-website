# Handover: photo nudge, Website job 3 of 3 (PR #3572)

Branch `claude/photo-nudge`. Done: all five build points of BRIEF-photo-web3. Nothing left in the Website part. Still to do elsewhere: sending the email and the daily email line (admin repo).

## Facts
- The stop link is `https://www.bachatacalendar.co.uk/stop-photo-emails?t=<token>`. A bad or old token is only known after the tap; a missing one is said at once.
- Counts are kept per step AND outcome, once per page load, so one visit can count a failed save and a good one. `photo_picked` counts every file chosen, the wrong ones too. They are sent only from bachatacalendar.co.uk and its event addresses, never from previews (decision 16).
- Question 8 counts "reached" only while there is no photo. Question 8 and then the photo screen in one visit count once.
- The dancer-area check for the festival, rating and event doors is one fact, `areaAllowed`, published with the profile check in `ProfileCompletionChrome`. It is asked only for a person who lacks nothing but the photo. Until it answers, the doors go where they went before this feature.
- **Found and fixed: with job 2's code the BUILT site crashed on load** ("Cannot access 'D' before initialization", seen on /auth). `accountRouting.ts` read `ACCOUNT_HOME_PATH` while the file loaded, and in the build that value lives in a chunk that imports this one back. Unit tests cannot see this; the build specs (`playwright.build.config.ts`) can. Do not read an imported path at the top level of that file.
- The build specs are partly red on `main` on this machine too: organiser home screens, the axe checks in `auth-consent`, `invite-who-duplicates`, and the invite with an unfinished or finished dancer. Every spec red here was red on `main` as well, except `team-invite-new`: job 2 sends it to the photo screen, so its test now expects that.
- The helper `aboutInline` was changed for P580, but the one spec that uses it stops before that line, here and on `main` (the 1px test photo never enables Continue).
- The stop button is 37px tall, as drawn. The site's own guidance prefers 44px.
- tsc run on the final tree (`tsconfig.app.json`): 0 errors in branch files.

## PR body addition (`gh` is not allowed in this job: paste under job 2's text, one set of labels)

## Summary, job 3
- New page `/stop-photo-emails?t=<token>`: opening it does nothing; its one button stops the photo emails, signed in or not.
- Privacy page: the two agreed wordings.
- Four photo counts on the photo screen and sign-up question 8.
- P580: no "Photo uploaded!" message; the picture in the frame is the proof.
- Fixed a job 2 crash: the built site failed to load (details in the handover).
- Review lows: a failed sign-out on the photo screen says so and stays; the festival, rating and event doors open the photo screen only when the dancer area is open to that person; padlocked tabs fit on screens narrower than 390.
- Tests changed: photo-door tests now say the dancer area is open, and check the closed case too. Two were left red by job 2: `dancerAppHomeNights` (the photo-only link was meant to change) and `posterEditPhoto` (its style reader could not read inside `@media`; job 2's styles are now scoped as it asks).
- More than the 15 files in the brief: the extras are tests, the two route lists, the breadcrumb list, and the profile check that carries `areaAllowed`.

## Verified on real data
- Shapes surveyed: production dancer profiles, counts only. Live: 45 lack only the photo, 68 lack the photo and more, 71 lack something else, 128 finished. Archived: 68. The stop function exists, may be called signed out, and answers as the brief says; the live counter accepts all four photo names.
- Checks run: the full unit suite (1,646 files, about 42,000 tests; the failures left are three live-database files that need a real key, plus one file that needs this machine's NODE_PATH unset, and it passes that way); typecheck; no new lint errors in changed files; dancer-area isolation; unused code; mojibake.
- The last routing fix came after the full suite; the 172 test files around it were run again and pass.
- Build specs (production build): sign-in page loads, dancer sign-up and sign-in journeys and the new-e-mail team invite pass. The other red ones are red on `main` too.
- NOT verified: a real stop link (the function was read, never called); a count arriving in production; the preview; CI results; a real account.
## Phone QA
- Sizes checked: 390x844, 360x844 and 320x844, no sideways scroll on the stop page, privacy page, Home and Tickets
- Walked: local dev server, made-up backend. Stop page: asks, no signal, tap again, stopped, missing link; words, sizes and colours match cases 52, 53, 55 and 56. Padlocked tabs on Home: 390 unchanged, 360 and 320 no longer touch
- Not verified: a real phone; the photo counts, the failed sign-out and the closed-area doors in a browser (tests only)
