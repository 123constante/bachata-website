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
