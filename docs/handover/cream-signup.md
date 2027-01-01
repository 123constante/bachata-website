# cream-signup handover (ticket dt_676c38b16c18, 2027-01-01)

Branch `claude/cream-signup`. The bot opens the PR on push; this session could not read or edit it (gh pr refused, gh api barred), so the PR body below still has to be pasted in.

Done: every screen in the brief is built and wired; tests updated; short join walk green at 390 and 320.
tsc run on the code in this commit: 0 errors in branch files.

Left / next steps:
1. Decide the frozen-file conflict ("Red" below): change the drawing files on claude/dancers-cream-draw and every cream job, or allow them in the guards. Then apply it.
2. Paste the PR body, add the preview URL, read CI per job.
3. Compare eslint on the changed files with main; run the rest of the e2e gate.
4. Walk WhatsApp, Welcome back and the reminder welcome in a browser; independent review.

---- PR body ----

Cream sign-up questions, welcome back and load failure (v3 sign-up path), per docs/briefs/cream-signup.md v2. PARTIAL: one decision is open, see "Red".

**Red, needs a decision.** The three drawing files are frozen (byte for byte) but break three repo rules. Nothing was loosened.
- `journeyGuards.test.tsx`: `<img>` in cream/parts.tsx and cream/Signup.tsx instead of PersonAvatar.
- `dancerAppReviewFixes.test.ts` S8: a raw middle dot in cream/Signup.tsx line 191 (ExtraScreen).
- knip: ExtraScreen, PhotoScreen, YoureInScreen, Extra, PhotoState are exported and unused here. cream-extras uses ExtraScreen, Extra and YoureInScreen. The knip baseline is not a file a dancer-area PR may change.

**Outside the brief's file list**
- New `onboarding/CreamMusts.tsx`: country, year, partner and WhatsApp live in setup-profile, which this job may not edit. It uses that module's reads, saves, drafts and error words.
- New `creamSignup.test.tsx`, and existing tests of these screens updated.
- cream.css also styles html, body and every p, so it is not imported: `creamRules` uses only its `.dc` rules, only while a cream screen shows.

**Differences kept or made**
- Live kept: WhatsApp show switch starts Off; any typed number is sent and the server decides; the uploader keeps its own photo tips and steps.
- Drawing followed: Continue is off with a reason under it (was tappable); the "Is this your name?" heading is now a line under the box; the reminder email's welcome loses its face-wall picture.
- Drawing followed, please check: the city step no longer says "Everyone can see your name, city and photo", nor shows the message-us link when the list has matches.
- When questions that can be skipped follow, the missing list is read once more.

**Finishing without a photo (P945).** No path inside these files finishes the new-dancer join without one. Ways to leave without finishing: "Not now" on Welcome back (drawn, new), on the sign-in resume, on the reminder email screen and on the Dancers-page questions; a teacher is handed to the teacher journey, which asks there. Out of tries today: Upload is off, so there is no way on (cream-uploader).

**Build rules:** 1 creamSignup "one save at a time", firstNameLetter "busy"; 2 n/a; 3 creamSignup "the city list" and "the page does not load", joinChunkFails; 4 creamSignup tables; 5 callers grepped, teacher journey keeps the old look; 6 onboardingPosterDrafts; 7 n/a (no guard changed).

## Verified on real data
- Shapes surveyed: read-only counts, 479 dancer profiles: 87 no name, 5 names under 3 letters, 0 over 40, 77 no city, 184 no role, 169 no photo (60 with only the photo left), 315 no country. 376 cities, longest name 26 letters, 3 names shared by two cities.
- Checks run: see the table below; fake-backend browser walk of the whole join.
- NOT verified: a real account on a preview; real photo upload; year and partner counts on real data; an independent review.

## Phone QA
- Sizes checked: 390x844 and 320x568, no sideways scroll.
- Walked: name, city, lead, photo screen, country, year, partner, ideal partner, You're in; list failure; failed save and Try again; phone Back. Name, photo, country, ideal partner and load failure compared by eye with their spec pictures.
- Not verified: a real phone; WhatsApp, Welcome back and the reminder welcome in a browser (unit tests only); flag pictures (host blocked here, emoji shown).

| Check | Result |
|---|---|
| tsc | 0 errors |
| unit tests | red: the 3 rows above. Also 17 that fail the same on main here (12 contract tests need the network, 5 integrityCouldNotRun). signupSource failed once in the full run and passed alone |
| knip | red: the 5 names above |
| dancer-area isolation, mojibake, integrity | pass |
| check:images strict | red on main too; this PR adds 2 (cream/parts.tsx, cream/Signup.tsx) |
| rpc-typing, wallclock, lint:architecture | red on main too |
| build, chunk-cycles | pass |
| bundle-budget, first-load-requests, lazy-route-css | red or cannot measure, same on main |
| e2e short join, sign-up step 4 (sign-up switches on) | 5 pass |
| e2e photo.spec "main button of every step" (switches off) | 3 fail, same test fails on main here |
| rest of test:e2e, test:e2e:p3, full eslint | not run. eslint on the 4 main files: 19 errors, not compared with main |

| Button | Destination | Look |
|---|---|---|
| Back | one question back; first question after the photo: the photo | prototype |
| Continue / Try again | saves, next question | prototype |
| City, role, country, year, partner choices | picked, fills the badge | prototype |
| Message us on WhatsApp | WhatsApp with a message ready | prototype |
| Skip for now (ideal partner) | saves the yes and what is filled in, next | prototype |
| Upload photo, Use this photo, Choose another photo | shared uploader | prototype frame |
| Carry on where I was | the question they were on | prototype |
| Not now | where they were going, or Home | prototype |
| Try again / Back to the calendar (load failure) | reads again / calendar | prototype |
