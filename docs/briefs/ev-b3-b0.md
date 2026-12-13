# ev-b3 B0: split NightBody into slot components

Size: 5 files, 400 lines
Design: refactor only: no visible change. Today's screen is the design.

Read this brief with `git fetch origin brief/ev-b3 && git show FETCH_HEAD:docs/briefs/<file>`. Never run `gh api`. All paths are under `src/modules/organiser/p3`.

Rules:
- The new look shows only when `flags.organiserMatchEventPage` (from `@/lib/featureFlags`) is on. Flag off keeps today's DOM and words exactly.
- Keep new words in your own copy file, not `v2/copy.ts`. HTML entities in JSX, never raw Unicode punctuation.
- CSS sizes in px from the spec (phones use a 13.5px root), font stack starts with "Inter Variable".
- Typed input is never lost on an error. A control that cannot work is disabled with a reason. Saving an untouched sheet sends no command.
- Edit only the files listed. If a frame needs another file, do not edit it: name the frame and reason in the PR body.

## Build
Move four areas out of `v2/NightBody.tsx` into their own components that behave exactly as today (same DOM, test ids, words, save calls):
1. New `v2/NightDate.tsx`: a slot for moving the date (renders nothing today), placed above the timeline.
2. New `v2/NightCancelled.tsx`: the `NightCancelArea` block and its ended-series rule.
3. New `v2/NightPlace.tsx`: the venue sheet (`WhereSheet`) mount.
4. New `v2/NightVideo.tsx`: the Video chip and what it opens (today the flyer sheet).

Pass `ws`, `date`, `soldCount` and `onOpenTickets` to the slots so later briefs only edit the slot files. No flag needed. Existing tests must pass without edits. Do not touch `v2/WhereSheet.tsx`.

## Done when
`npx tsc --noEmit -p tsconfig.app.json` has 0 errors in your files and the organiser tests pass. Commit, push, and put `[worker-done <ticket>]` in the last commit subject.
