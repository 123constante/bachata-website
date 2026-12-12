# Fix round 1 for website PR #3073 (New event, part E2)

Size: 5 files, 250 lines

Work on the existing branch `claude/new-night-e2` (head c7206d51). Do not open a new branch or PR. Flag `organiserMatchCreate` stays off. Max 5 files, 400 changed lines. Review report: `git show origin/claude/review-3073-r1:docs/review/3073-r1.md`.

All paths are under `src/modules/organiser/p3/new/`.

## Inventory first

Write `docs/briefs/HANDOVER-new-night-e2-fix1.md` before changing code. It has two tables.

1. Every session field and state the draft can hold (`SessForm`, `model.ts`, flyer prefill, blank starting rows): where each one is shown and edited, with file:line, and any gap.
2. Every save step in `savePlan` (`model.ts`): can the organiser change what it sends after it has landed (save stopped at "details" or "partial"), and is the change sent on the next Go live or Try again?

## Fix 1 (blocking): a change made after a step landed is never sent

`useCreateSave.ts` skips any step already in `done.current` (about line 407). After the sessions step lands, an edit or "Remove this one" followed by Go live or Try again sends nothing: the event goes live with the old sessions.

- Fix the class in one place: a landed step counts as done only while its command is unchanged. This covers `sessions`, `repeat` and the `date:` steps. `create` and `cover` keep their current handling.
- Check every reader of `done.current` (the plan loop, the `left` lists, the probe path, `created()`), so "Not saved yet: ..." stays correct.
- Check that the sessions command is the same on two calls with an unchanged draft. If it is not (for example fresh ids), compare on the draft's sessions instead, so an untouched retry sends nothing extra.
- Removing every session after the sessions step landed: `savePlan` then has no `sessions` step, so the server keeps the old ones. Make the next save send the empty programme if the server command allows it. Read the command's validation first. If it does not allow it, block with the existing "needs a start and end on every session" style of message and say so in the handover.
- An extra date removed after its step landed needs a remove command. Do not build that here; record it in the handover as a gap if it is real.
- Tests (new cases in `__tests__/newNightTimeline.test.tsx` or beside `__tests__/review3.test.tsx`), red on the unfixed code first: (a) Go live stops at "details", edit a session end time, Go live again: the new time is sent; (b) `live` step fails, remove a session, Try again: the new programme is sent before `live`; (c) unchanged retry sends `sessions` only once.

## Fix 2: Remove button spacing

`newNight.css` `.nns-quiet`: `margin-top: 10px` (now 8px).

## Done

- Report: what was red before the fix, test counts, typecheck result, what was not verified.
- Edit source over 2 KB with `scripts/safe-edit.py`.
- In the handover, note: the timeline sorts with the shared 8am rollover (`model/time.ts`), not 06:00, on purpose.
