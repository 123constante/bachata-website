# Handover: flyer inbox W5 (new event, not sure, unread)

Branch `feat/flyer-inbox-w5`. Brief: `docs/briefs/flyer-inbox-w5.md` on `brief/flyer-inbox-w5`. PR: none yet.

## Done
- All five items of the brief are built. What each does, the trace to the live pages, the checks and the tap table are in `docs/handover/flyer-inbox-w5-pr-body.md`.
- New files: `newEventPlan.ts` (boxes, what is missing, commands), `NewEventCard.tsx`, `AskCard.tsx`, `__tests__/newEventPlan.test.ts`. The save is `saveNew` in `applyCard.ts`.
- The status of an unread flyer is never changed. A picked event stays on the phone and apply is sent on the failed card.

## Open
1. **Open the pull request.** A cloud session cannot (`gh pr create` is refused, `gh api` is forbidden by the worker rules), and the bot opens one only for `claude/**` and `ccr-*` branches. Use the PR text file as the body.
2. **The database job for unread flyers is not on production** (read 2026-12-31: `_flyer_inbox_apply_open_v1` still answers `not_ready` and `not_read`, and `_flyer_inbox_apply_close_v1` needs `ready` and a read). Flyers that were read work without it.
3. An independent review, a preview address and one real Go live on a phone. Create plus go live in one batch was read in the functions, never run.

## Good to know
- The event id and step keys are made from the card id, so a retry from any phone asks for the same event.
- In the browser walk with a fake server, `/rest/v1/cities` must answer one object, not a list, or the city is missing.
- The unit suite rewrites line endings in some `.snap` files: restore them.
- `.githooks` files are not executable in a fresh clone, so git skips them. `pre-commit` was run by hand; `pre-push` was not, the full unit suite was run instead.
- tsc run on the last code commit: 0 errors in branch files.

## Fix round (brief `flyer-inbox-w5-fix1`)
- Done: all three fixes, with tests. PR #3967 is open on this branch.
- Open: the note for PR #3967 is only in `flyer-inbox-w5-pr-body.md` (a cloud worker cannot edit a PR without `gh api`). The PR text there still says the old single screen until someone copies the file over.
- Open: independent review, preview check and one real Go live on a phone.
- tsc (`tsconfig.app.json`) run on the last code commit: 0 errors in branch files.
