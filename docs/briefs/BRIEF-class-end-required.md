# WEBSITE: classes need an end time again (only parties may be blank)

Brief-version: 2

Read this brief with `git fetch origin brief/class-end-required && git show FETCH_HEAD:docs/briefs/BRIEF-class-end-required.md`. Never run `gh api`.

Owner click 2026-12-24, after #3610: a class, masterclass or performance needs an end time again. Only a party may be saved with no end ("till late"). The room and one-off-date fixes from #3610 stay exactly as they are. No layout or design change. No switch.

1. `SessionSheetV2.tsx`: `endOptional` applies only when the draft type is `party`.
2. Keep one exception: a stored row that already has no end, with its type and start unchanged, can still be renamed and saved. Changing its type or start loses the exception.
3. An empty end must say "Add an end time." (copy in `copy.ts`), not "Ends before it starts. Check the end time.". Keep the old message for an end before the start. An equal start and end keeps today's behaviour.
4. Switching the type in the open sheet (party to class and back) applies the right rule at once. Any hint that says the end may be blank shows for parties only.
5. `NightBody.tsx` `saveToEvent`: untouched stored classes with no end must not block a save of another row. Change it only if a test shows the sheet rule can be bypassed.

Tests: each of 1 to 4 gets a case; the new-class-with-no-end and the message cases must fail on the current code. Update the #3610 tests that expect a class to save with no end. Run tests, lint and the CI checks most likely to fail before the last push. One PR. If `gh pr create` is refused, push the branch and leave the PR body in `docs/handover/class-end-required-pr-body.md`. Say "Not verified" for anything you could not check.

Size: 5 files, 120 lines

## Six situations
- Signed out: n/a because the editor is behind the organiser gate, unchanged
- No signal: a failed save keeps the typed class, as today; do not change that
- Reload or Back: a saved party with no end reopens with the end empty; a saved class reopens with its end
- Second save: saving again with nothing changed sends no command
- Account type: owner or manager, as today
- Off or not loaded: n/a because no switch and no new data load

## What main lacks
- A class sheet that refuses a new empty end with its own message. -- grep: endOptional

## Files
- src/modules/organiser/p3/v2/SessionSheetV2.tsx
- src/modules/organiser/p3/v2/NightBody.tsx
- src/modules/organiser/p3/v2/copy.ts
