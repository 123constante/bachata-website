# ev-b3 D2b fix1 (website PR 3165, branch claude/ev-b3-d2b)

Size: 3 files, 30 lines
Design: frames in branch `brief/ev-b3-d2b`, `docs/briefs/ev-b3-d2b-frames.md`.

All paths under `src/modules/organiser/p3/r4`.

1. `PastSheets.tsx` past-date tiles (frame ev-d-past-date): number `<b>` first, label after it. `pastSheets.css` `.pst-tile`: `display:flex; flex-direction:column; justify-content:center`.
2. `PastSheets.tsx` past-events tiles (frame ev-d-past-events): three lines, `{dow}<b>{day}</b>{mon}`, as `Tile` in `R4EventsMatch.tsx`. Inside this sheet the number is `#6b5f57` (style s10); leave the dates strip on the page as it is.
3. `PastSheets.tsx` past events: `q.data?.kind === 'refused'` must show the same error block with "Try again", never "No past events yet."
4. `__tests__/pastSheets.test.tsx`: add the refused case, and flag off: "See past events" shows `r4-events-past` and opens no dialog.

Done when `npm run typecheck` has 0 errors in your files and the organiser tests pass. Commit, push, `[worker-done <ticket>]` in the last commit subject.
