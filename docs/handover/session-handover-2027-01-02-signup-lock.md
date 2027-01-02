# Handover: sign-up stage 2, the lock and the ask at every sign-in (ticket dt_d765e27b6b6e)

Branch `claude/signup-basics-lock`, from `claude/signup-basics-draw` (7c25362). Brief: `brief/signup-basics-lock` v2. No PR opened.

## What it does

- `must_finish` is read in `profileFinishApi.ts`. Only a plain `true` with a profile counts. `useMustFinish` (useMoreQuestions.ts) gives it to both gates.
- Shell (`/app/*`): locked pages open `/app/welcome?ask=1` with the way back. Open: the questions, the photo screen, Tickets. `/app/options` opens
  `/account/settings`. Home with `?o=` (back from paying) opens the ticket. A locked tab opens the first question.
- `DancerProfileGate`: locked opens `/finish-profile?returnTo=`.
- Leaving the questions with one unanswered goes to the site's home `/`, because the page they wanted would send them straight back.
- A save's answer opens the lock at once. An older read or an older save that answers late never replaces it.
- Sign-in: every new sign-in asks all that is left. Skips kept on the phone are dropped then, except the country.

## For the reviewer

1. **One test changed its meaning.** `AuthCallback.resume.test.tsx`, '"Skip" on each ... no optional question returns' said the opposite of point 6
   of the brief ("Not now" on "You're in" stored every optional question as skipped, so later sign-ins did not ask). It now expects them to be asked
   again. This also brings back questions skipped ONE BY ONE: the phone stores both the same way. If the owner wants single skips kept, that needs
   a change in `MoreQuestionsFlow.tsx`, which the brief closed.
2. Seven test files that draw the gate without a query provider now stub `useMustFinish`, as they already stub the profile read. No assertion changed.
3. Files beyond the named ones: `focusChrome.ts` (the lock's page list) and `skippedQuestions.ts` (`forgetSkipped`). With the tests, the
   brief's 12 files / 600 lines is exceeded (22 files); the app code is 8 files.
4. The lock needs something the questions can ask. `must_finish: true` with only the country (or an unknown key) missing does not lock: it would loop.
5. `/app` does not wait for the read, so a locked person may see Home for a moment first. The account gate waits, at most 6 seconds, then opens.
6. A teacher with a compulsory blank is still left to the teacher journey at sign-in (existing skip, kept). The lock does not cover /account/t.
7. The SQL (admin PR #3978) could not be read from here: no access to that repo. The key name and shape are taken from the brief. Check that
   `must_finish` is a top-level boolean in BOTH `my_profile_missing_v2` and `my_profile_finish_save_v2`.

## Checks (by CI job)

| Job | Step | Result |
|---|---|---|
| typecheck | `npx tsc --noEmit -p .` | pass, but it checks no files (the root tsconfig only has references) |
| typecheck | `npx tsc --noEmit -p tsconfig.app.json` | 1 error, on the base too: `MoreQuestionsFlow.test.tsx:345` `showWhatsApp` |
| typecheck | rpc-typing, wallclock-brand | RED, same output as the base |
| unit-tests | full suite (EdgeTtl files left out, as `test:unit` does) | RED. 50,285 pass, 175 fail. 63 came from this branch and are fixed; 112 fail on the base too |
| unit-tests | hook lint against the base branch | pass |
| unit-tests | dancer-area isolation | RED on the base: the same 5 files (prototype/signup-basics, JoinQuestions.tsx); none from this branch |
| knip | `check-knip.mjs` | pass |
| architecture | legacy tables, legacy program RPCs, integrity, mojibake | pass |
| architecture | `lint:architecture`, `check:images` (strict) | RED, same findings as the base |
| perf-budget | build, chunk-cycles | pass |
| perf-budget | bundle-budget, first-load-requests, lazy-route-css | fail here with output identical to the base's (the guards cannot read this container's build) |
| e2e, lighthouse, preview jobs | | not run |

The full suite was not run again after the fix (test files only); the 108 test files around it were: 2,205 pass.
The 112: sign-up screen tests (the other worker's job), and contract tests needing a live database key or this container's set-up.

## Verified

- Never locked: server says false, no key, null, "true" as text, no profile, failed, slow, malformed, signed out, another person's cached answer.
- Locked: each dancer page; QR and order return reachable; real question screens, "Not now" and Back with no loop; failed save keeps the answer;
  double tap writes once; last answer opens Home with no reload.
- Prod (read only, 2027-01-02): neither function contains `must_finish` yet, so shipping this first locks nobody.

## NOT verified

- No browser walk at 390x844, no phone test.
- Against the real SQL, or a real account that the server says must finish.
- Two tabs open at once (only two saves racing in one tab are tested).
- Git hooks did not run (not executable in this container), nor `npm run pre-ship`.
