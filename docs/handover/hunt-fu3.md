# Handover: hunt-fu3

Branch `claude/hunt-fu3`, code commit bd88a46. All three brief items done.

**PR not opened:** `gh pr create` is refused in the cloud session (GraphQL) and the task forbids `gh api`. Open it from this branch against `main`.
Title: `fix: hunt follow-ups 3 (cancelled date past repeat end, refused-sale promo words)`
No UI path changed, so no Phone QA section. CI and the preview have not been checked.

Checks run on bd88a46:
- tsc run on bd88a46: 0 errors in branch files.
- knip, dancer-area isolation, mojibake: pass.
- test:unit: 17 failures in 5 contract/integrity files (eventViewCompat, integrityCouldNotRun, latestEvents, occurrenceProgram, publicEventPageLineup). The same 17 fail on origin/main 6d6cfe0 here.
- No browser walk. `scripts/prepush-check.mjs` does not exist.

## PR body

## Summary
Three follow-ups from the 2026-12-26 bug hunt (brief `docs/briefs/hunt-fu3.md` on `brief/hunt-fu3`).

1. Organiser create: a cancelled date past the repeat end came back on save (test written first; it failed). `moveOldDate` now uses one "on the night and not past the end" check for restore, move and add-back. A date still on past the end now moves to a free date inside it, and a move never targets a date past the end.
2. Promo code: `outside_sales_window`, `night_ended`, `night_cancelled` have their own words (all three can come from `ticket_promo_basket_preview_v1`, read live). The line under Buy also stops saying to remove the code for these three, and Apply is no longer described as "Change the code". The existing matrix assertion was changed for those three reasons only, to the new exact strings.
3. `kindKeep.test.tsx`: the second phone Back test now asserts step 1 and `guards()` 1.

Noticed, not changed: `wrong_night`, `night_required` and `not_course_night` can also come from the preview and still show the generic line.

## Verified on real data
- Shapes surveyed: live function definitions of the basket preview and its sale, night and code refusals (read-only). No row counts.
- Checks run: new tests failed without the fix and pass with it; tickets and kindKeep vitest; tsc; dancer area isolation.
- NOT verified: production rows; no browser walk (no layout or style change).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiEoV8T1KxQWnXr9Akk
