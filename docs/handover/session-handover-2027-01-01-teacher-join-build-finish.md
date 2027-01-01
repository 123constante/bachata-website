# Handover: teacher-join-build, finishing job (PARTIAL)

Branch `claude/teacher-join-build` (holds `origin/claude/teacher-area-home` and `origin/main` 30189ad). No PR: the brief says one PR is opened later for all three jobs. Brief: `brief/teacher-join-build:docs/briefs/BRIEF-teacher-join-build-finish.md`. Stopped at the 30% context gate.

## Done
1. `check:dancer-area-isolation` is green. The city draft is `cityDraft` in `teacher-way-in/draft.ts`; `FinishedTeacherPage.tsx` is out of the allow-list.
2. The red `teacher-way-in` tests are moved to the drawn screens, with new ones: late search reply, decline, skip on parts 1 to 3, gate, return address.
3. The four pages are built: `ClassJoinPage`, `TeacherClaimPage`, `ClaimAnyonePage`, and `TeacherLinkClaimPage` (switch off), which now uses the same `ClaimScreen`. Shared: `useInviteTap.ts` and `views/InviteScreens.tsx`. A tap signed out is kept per link and runs once after sign-in. "Already claimed" shows. A switched-off teacher role says so. The set-up card step is unchanged.
4. P979: `JourneyFirst` keeps the full asked-for address (`returnAfterQuestions`) for Back and for the end.

Bugs found and fixed on the way:
- "Try again" after a failed city save went on without saving the city.
- "Try again" after a failed "No, I do not teach" would have sent the ticked styles.
- `messageUs` was not exported after the merge (`areas/shared/useRoleHome.ts` imports it).
- The main button was below the first screen under the site's bar.

## Left, in this order
1. **Walk not finished.** Not looked at: `/teach` past the first screen, every `/teach/questions` step, the gate, undo, and the dancer `MoreQuestionsFlow`. The brief asks for all of them at 390x844 and 320.
2. **Reload shows an empty page on `/join/class/:token`, on main too** (local dev server). `.route-shell` from `components/PageTransition.tsx` stays at opacity 0 after a reload. Not caused here and not in this brief's files. Check it on a real preview; if it happens there, people who reload an invite see nothing.
3. Tests of the edit and home jobs are still red (next section). The single PR cannot be green before they are moved over.
4. Real-data shape survey: not done.

## Checks
- tsc run on the code of the final commit (`tsconfig.app.json`): 0 errors in branch files of this job. Left: `app/routes/*`, and `organiser/shared/__tests__/goLiveWalk.matrix.test.tsx` (home/edit job).
- Join, class and claim tests, `inviteNoNav`, `claimNoNav`, e2e coverage: 729 passed. `signInCardDoors` and `firstNameScreens`: 99 passed.
- Full unit run (before the last fixes), still red and not from this job: `areas/__tests__` RoleDetails 63, screens 21, leaveBlocker 13, teacherStyles 10, restyle 5, fixpass 2; `TeacherProfileCheck` 29; `goLiveWalk.matrix` 2.
- Red on main too: TeachersOtherCities, eventViewCompat, latestEvents, occurrenceProgram, publicEventPageLineup, integrityCouldNotRun.
- Build: pass. knip: pass. mojibake: pass.
- Lint: FAIL, 7 links, none naming a file of this job: no-social-word, lint:architecture, rpc-typing, years-dancing-formatter (and its self-test), wallclock-brand, journey-grid. Not compared with main one by one. e2e-spec-coverage was the eighth and is fixed.
- eslint on this job's files: 6 errors left (set state in an effect; a ref read through `run` in `ClaimAnyonePage`). The pre-ship ratchet was not run.
- Browser walk, made-up data, 390x844 with a 320 spill check: 20 of 20 pass (`tests/e2e/teacher-join-walk.spec.ts`). Twelve of the shots were looked at, by eye, not measured against the specs.
- The repo's git hooks are not executable in this clone, so git skipped them.

## Differences from the drawing
- The email step is the live email box ("Enter your email", "Send my code", amber), not the drawn "What is your email?" screen.
- The ring shows one letter, not two. The site's bar stays above the screens.
- "Claim asked for" keeps the live words ("Thanks"). With sign-in doors off, the email step has "Create account" and "I already have an account".
- Signed in, the admin link says only "This link works once."

## Six situations (invite, class and claim pages)
| Situation | State |
|---|---|
| Signed out | tested: returns to the same link; class details come back after an expired session |
| No signal | tested: load and save both say so; the button sends again |
| Reload or Back | tested for class details; see item 2 above |
| Second save | tested: two taps are one write |
| Account type | the claim link says Teacher, DJ or Dancer; class and organiser invites are for teachers only |
| Off or not loaded | tested: pale rows, error with Try again, switched off with "Message us" |

## Taps
| Button | Destination | Prototype/OLD |
|---|---|---|
| Claim my profile / Show me on the class / This is me | email step, or the claim itself when signed in | prototype |
| Send my code | live code step | OLD (live email box) |
| Save and show me on the class | You're on the class | prototype |
| Continue | `/account/t` | prototype |
| Sign in (link used) | `/auth`, then back to the link | OLD (live sign-in page) |
| Go to Bachata Calendar / Done | `/` | prototype |
| Try again | reads again | prototype |
| Message us | WhatsApp | prototype |
| Back (email step, class details) | the invite | prototype |

Two rows are OLD, so by the brief's own rule this is not done.
