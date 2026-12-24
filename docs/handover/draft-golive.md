# Handover: draft go-live (P654, ticket dt_e55e208f68de)

Branch `claude/draft-golive`. **No PR yet**: this worker may use plain git only (no `gh api`), and `gh pr` is refused in the cloud container. The finished PR body is `docs/handover/draft-golive-pr-body.md`.

## Done
- The approved screens are in, with the red marks on the night view, every view, one-off, and one-off with no date.
- One-run restart and publish, plain words for each refusal, saves go to the event, "Save" on drafts.
- Tests, guards and a 390 / 320 walk: see the PR body for results and for what was not run.

## Open
1. Open the PR from the body file, add the preview URL, wait for CI.
2. Run `/code-review` once on the diff (save and routing change), then fix what it finds.
3. Run the remaining `architecture-guard.yml` steps and the e2e smoke specs.
4. Put a copy of each real draft shape live before release (plan P5). Take the snapshot of the five stale drafts first: their passed dates are dropped when they go live.
5. Decide on the end time: the class sheet still refuses a class with a start only.

## Good to know
- `EveryShell.tsx` was not in the brief's file list, so `useMarkedParts` (leftMarks.tsx) marks its chips from outside.
- `saveWord()` (copySession.ts) is set by EditorV2 because `SessionSheetV2.tsx` was not in the list either.
