# Who still needs what: fix round 1, the dancer-app onboarding

Continue on branch `claude/who-needs-what-screens` (PR #3652, head 449ea75b4). Read `docs/handover/who-needs-what-screens.md` on it first.

## The gap
The dancer area is open on production (`dancer_area_open` = true), so most new sign-ups go to `/app/onboarding`
(`src/modules/dancer-app/screens/onboarding/`). It never asks nationality, languages or start year, so they cannot finish.

## What to build
- After the existing onboarding questions, ask whatever is still missing of nationality, languages and start year, one per screen.
- Reuse `MoreQuestionsFlow` / `MoreQuestions` / `useMoreQuestions` from `src/modules/setup-profile/`. The design is those drawn screens; no new design.
- Every way the onboarding ends for a dancer must pass through this (check each variant: v3, neon, poster), before or instead of leaving, never after the person has gone.
- Do not ask twice: a start year the onboarding already saved must not be asked again.
- Not now / leave carries on to where onboarding would have gone. No gate changes, no loop, no redirect back.
- If the dancer-area isolation check (`scripts/check-dancer-area-isolation.mjs`) refuses the import, use the smallest allowed way (shared location or allowlist entry) and say which.
- Also update the PR body of #3652 text in your report: it lists this gap under "Not as briefed".

## Rules
- Typed input is never lost on any error. Saved answers survive reload and Back. Two taps save once.
- Never treat a dancer as unfinished while loading. A failed read lets the person carry on.
- Nothing spills sideways at 320 wide. No switch. Undo is reverting the PR.
- Add tests that fail if an onboarding ending skips the three questions.
- Run the checks CI fails most before the last push. Do not merge, approve or apply. Stop after the push and report: files changed, tested, not tested.

Brief-version: 2
Size: 6 files, 250 lines

## What main lacks
- changes: the dancer-app onboarding does not ask the three new questions -- grep: MoreQuestionsFlow

## Files
- src/modules/dancer-app/screens/onboarding/
- src/modules/setup-profile/
- scripts/dancer-area-isolation-allowlist.json (only if the check needs it)
- docs/handover/who-needs-what-screens.md

## Six situations
- Signed out: onboarding's existing sign-in guard; after sign-in, back to the same step.
- No signal: typed answers stay on screen with a retry.
- Reload or Back: saved answers are kept; only what is still missing is asked.
- Second save: nothing doubled; empty answers never wipe a stored one.
- Account type: organiser and teacher accounts answer the same; "I don't dance yet" covers start year.
- Off or not loaded: with the dancer area closed, behaviour is unchanged; while loading, never treated as unfinished.
