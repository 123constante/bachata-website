# P491 W5b: setup card on class join and raffle win

Size: 5 files 200 lines
Branch: `claude/p491-setup-web` (all P491 website slices go on this ONE branch, one PR #3472; do not merge).
Design: https://claude.ai/artifact/E4rSfz7KBcBLn9HXvvektc (prompt card).
Never run `gh api`. Read this brief with `git fetch origin brief/p491-setup-web && git show FETCH_HEAD:docs/briefs/BRIEF-p491-w5b.md`.

## Problem
`ensure_my_dancer_profile_v1` answers `created:false` with no error when the account's own row is HIDDEN
(archived). Both pages then carry on and end on a form that cannot save (`no_profile`).

## Change (only the "no dancer profile" case, detected by the `no_profile` error of `my_dancer_edit_v1` /
`fetchMyDancerEdit` AFTER ensure has run)
1. `src/modules/class-join/ClassJoinPage.tsx`, `redeem`: on `no_teacher_profile`, if `fetchMyDancerEdit`
   fails with code `no_profile`, show a new `setup` step: `SetupPromptCard` plus a "Back to the calendar" link to
   `/`. Its return path is the current `/join/class/<token>`, so the person comes back and taps again. Any other
   fetch failure keeps today's behaviour.
2. `src/pages/RaffleWin.tsx`, `onLockTap`: when `readProfile` fails because of `no_profile`, show the same card
   and way out instead of the empty `ProfileSteps` form. Return path is the current `/raffle/win/<token>`. Any
   other failure keeps today's behaviour. The photo-notice peek stays silent. Nothing is restored silently.
Check `/finish-profile` accepts both return paths; if not, say so and fix in the smallest way.
Use `SetupPromptCard` from `src/modules/setup-profile` as it is on the branch (W5a may add optional kicker and
title props; default text is right here). No dancer-app UI imports beyond what each file already has.
`TeacherClaimPage` does not call ensure: check that and leave it unless it really dead-ends.

## Tests
Class join and raffle win: hidden own profile shows the card with the right href and a way out, and no form;
a normal account is unchanged. Run class-join, raffle-win, setup-profile tests, journeyGuards, `npx tsc`, `npx knip`.

Handover: `docs/handover/p491-w5b.md`, 15 lines max, with "Not verified".
