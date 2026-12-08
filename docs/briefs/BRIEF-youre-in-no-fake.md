# BRIEF: remove the made-up rows from the dancer "You're in" screen (P372)

Branch: `claude/youre-in-no-fake` from `origin/main`. One PR. Owner answered "Build this: remove them" on 2026-12-08.

Size: 3 files, 40 lines

## Problem
`src/modules/dancer-app/screens/onboarding/neon/YoureIn.tsx` shows four hardcoded rows (`YOURE_IN_ROWS`: three events that do not exist and "12 near you") as if they were real. New dancers see them right after sign-up.

## Change
1. In `YoureIn.tsx`, delete `YOURE_IN_ROWS`, its comment, and the block that maps over it.
2. Keep everything else exactly as it is: the heading "You're in, {firstName}! 🎉", the line "Welcome to the London bachata scene.", the "Make your profile shine" bar pinned at the bottom, and the timed `onDone`.
3. In `src/modules/dancer-app/screens/onboarding/__tests__/neonFlow.test.tsx`, drop the `YOURE_IN_ROWS` import and its assertion. Assert instead that no `youre-in-row` is rendered and that the heading, welcome line and bar are still shown.
4. Remove any CSS only if it is used by nothing but these rows. Check with a search first.

## Limits
- Touch only files under `src/modules/dancer-app/` (plus `docs/handover` if your instructions require a handover).
- No new switch, no new wording, no replacement content.
- Run the tests for the files you touch and the type check.

Do not merge or approve. Stop after the push and the PR, and report.
