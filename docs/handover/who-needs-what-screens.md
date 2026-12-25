# Who still needs what: website screens (job 2)

Brief: `docs/briefs/who-needs-what-screens.md` on `brief/who-needs-what-screens`, version 2. Branch `claude/who-needs-what-screens`.

## Done
- `/finish-profile`: after the original four, asks nationality, languages and start year, one per screen, only what is missing. Not now leaves. Each answer saves on Continue.
- "Set up my profile" flow: the same, with one running count ("5 of 7"). The Welcome names all seven.
- Raffle winner: before the night is locked, start year, surname, Instagram (or "I don't have it"), phone, styles and bio, all required. Coming back by the same link asks only what is left.
- `HoldForMoreQuestions` stops the dancer-area redirect leaving `/finish-profile` while these are unanswered. No gate changed.
- Drawing page, its route and the drawing lines are gone. `StopEmailsView.tsx` is not on this branch.

## Left, needs a decision
1. **The dancer-app onboarding (`/app/onboarding`) does not ask nationality or languages.** With the dancer area open, an unfinished dancer without the "Set up my profile" marker is sent there, so most ordinary sign-ups never see the new questions. It is outside the brief's file list and the dancer-area isolation check.
2. On a plain visit to `/finish-profile`, the original four are still one form, not one per screen. `tests/regression/today/finishProfile.today.test.tsx` pins that form and says it must pass unchanged. The new three are one per screen.
3. A winner whose phone number is on another account must give a different number; there is no other way on.
4. `ExtraSteps` now asks only the optional dance-partner question after the lock; its year, styles and bio branches are no longer reached from `RaffleWin`.

## Next steps
Decide 1 and 2. Neither needs a database change.

## State
- tsc run on dd0d03d: 0 errors in branch files.
- **The PR is not open.** `gh pr create` is refused in this session and the task forbids `gh api`. Title: "Finish profile asks seven things; raffle winners fill in every detail". The body below passed both PR body checks.
- CI on the PR has not run. The Vercel preview was not checked: this session cannot reach Vercel.

## PR body

Finishing a dancer profile now also asks nationality, languages and start year, and a raffle winner must fill in every detail before locking a night.

- `/finish-profile` and "Set up my profile": the three new questions come one per screen, only when missing. "I don't dance yet" answers start year. Not now leaves, and no gate changed.
- Raffle winner: start year, surname, Instagram (or "I don't have it"), phone, styles and bio, all required, before the lock. Coming back by the same link asks only what is left. After the lock only the optional dance-partner question remains.
- If the profile read fails, `/finish-profile` lets the person carry on. The raffle page shows its Retry screen.
- The drawing page and its route are removed.

**Not as briefed**
- `/app/onboarding` does not ask nationality or languages. With the dancer area open, unfinished dancers without the setup marker are sent there, so most ordinary sign-ups do not see the new questions. It is outside the brief's files.
- On a plain visit, the original four stay on one form, because `finishProfile.today.test.tsx` pins it. The new three are one per screen.
- A winner whose phone is held by another account has to give a different number.

**Tests changed, and why**
- `RaffleWin.test.tsx`: the four skippable steps after the lock became required steps before it.
- `FinishProfileNoProfile.test.tsx`: the Welcome wording now covers seven questions. The restore line has no count, because the setup check knows only the original four.
- `finishProfile.today.test.tsx` and two cases in `FinishProfile.test.tsx` wait for the new read before checking the "complete" card. The snapshots are unchanged.
- The other raffle suites only gained a mock for the new read.

Undo: revert this PR.

## Verified on real data
- Shapes surveyed: read-only on production, counts only. 390 profiles: 229 lack all three new answers, 65 lack nationality and languages, 48 have all three, 34 lack only start year, 14 are other mixes. Of surname, Instagram, phone and bio, 255 of the 383 in the 12 largest groups have none and 4 have all. Two nationalities are home-nation codes. Function bodies of `my_profile_missing_v2`, `my_profile_finish_save_v2` and `profile_missing_v2` were read on production.
- Checks run: tsc 0 errors. Every unit test file reported; 17 tests in 5 files fail (integrityCouldNotRun and four contract files), and the same 17 fail on main here because they need network access. The full run did not exit by itself: 4 files were still queued and passed when run alone. Knip, dancer-area isolation, mojibake, integrity, legacy tables and legacy program RPCs pass. lint:architecture (50) and check:images (strict) fail with exactly the same output as main.
- NOT verified: no save was made against the production database; the browser walk used a fake backend shaped from the live functions. Not tried on a real phone. Preview URL not checked.
## Phone QA
- Sizes checked: 390x844 and 320x568, no sideways spill on any new screen.
- Walked: nationality, languages and start year with a failed save and retry, Back and reload, dancer area open; the raffle winner's six questions, leaving half way and returning by the link, and a phone number another account holds.
- Not verified: "Set up my profile" from an account with no profile, and the photo step, were not walked in the browser. Signed-out return was not walked; it uses the existing sign-in guard.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiExenBwhYT871y3ReC
