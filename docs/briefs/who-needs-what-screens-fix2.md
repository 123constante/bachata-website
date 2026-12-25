# Who still needs what: fix round 2 (review findings)

Continue on branch `claude/who-needs-what-screens` (PR #3652, head 0bf6da965).

## Fix
1. Block. `src/modules/raffle-win/profile/WinnerFlow.tsx` line 55: when another account holds the winner's number, the winner can never continue, so they lose the night or type a false number. Keep the warning on the first tap. A second Continue with the same number moves on without the phone being saved. Changing the number tries the save again. The message must say in plain words that tapping Continue again carries on. Same after a reload (two taps again). Add a test.
2. `src/pages/FinishProfile.tsx` around line 285, and `HoldForMoreQuestions`: the new read has no time limit, so a hung request leaves a blank page, also right after saving the four. Cap it at 6 seconds like onboarding does, then carry on. Add a test.
3. `src/pages/FinishProfile.tsx` around line 283: the history entries the questions add are never removed, so Back after "Not now" or the last answer can reopen them. Remove them the way `MoreBeforeLeaving` does. Add a test.

## Rules
Typed input is never lost. No gate changes. No switch. Run the checks CI fails most before the last push. Do not merge, approve or apply. Stop after the push and report.

Brief-version: 2
Size: 6 files, 150 lines

## What main lacks
- changes: a winner with a held phone number cannot continue on this branch -- grep: WinnerFlow

## Files
- src/modules/raffle-win/
- src/modules/setup-profile/
- src/pages/FinishProfile.tsx
- src/pages/__tests__/

## Six situations
- Signed out: unchanged sign-in guard.
- No signal: typed answers stay with a retry; a hung read carries on after 6 seconds.
- Reload or Back: saved answers kept; finished questions do not reopen.
- Second save: a second tap on a held number carries on, saves nothing twice.
- Account type: unchanged for organisers and teachers.
- Off or not loaded: never treated as unfinished while loading.
