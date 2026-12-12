# ev-shell: the "Every <day>" tab on the new event page

Size: 5 files, 400 lines. Flag `organiserMatchEventPage` (off); flag off keeps today's DOM and words.
Never run `gh api`. Paths under `src/modules/organiser/p3/v2`. Needs the merged one-off rows PR: `FactRow` is in `OneOffBody.tsx`; add `export` to it (add `OneOffBody.tsx` to your files).
Files: `EveryBody.tsx`, new `EveryShell.tsx`, `NightBody.tsx` (only to share code), `OneOffBody.tsx` (the export only), one new test. `EveryBody` reads the flag itself.

With the flag on, the Every tab still shows the old cards. Draw it like the new night page instead. Keep every
existing save function and sheet in `EveryBody.tsx`; only what is drawn changes. `EveryShell.tsx` gets rows and callbacks.

## Order (below the existing title, date row and arrows of the shell)
1. `NightTimeline` (from `../new/SheetSession`) over the USUAL programme (`progRows`, mapped the way `NightBody` maps rows).
   People drawn with the same face + tag renderer `NightBody` uses (move it to one shared function, no copy). Tags come from
   the next coming date that is not cancelled, the same queries NightBody uses; no coming date = no tags.
   Tapping a block opens `SessionSheetV2` with `ctx="usual"` (existing `progDone` / `progRemove`). Show `progProblem`.
2. "+ Add a class or party" (same class as `nb-add`) opens the same sheet with `row: null`.
3. Chips, same classes as the night page, in this order: Venue, Tickets, Flyer, Video, Description. Venue, Tickets,
   Flyer, Description use the existing Every handlers and `usual` sheets. Video does what the night page's Video chip does.
4. Rows with `FactRow`: Name (series name), Music ("Bachata, Sensual" or "None yet"), Repeats ("Weekly on Friday"),
   Organisers (page names). Each opens its existing sheet (name, music, repeat, orgs). Events that are not weekly or
   are drafts keep whatever those rows allow today.
5. The existing `EventStatus` (weekly) under the same condition as today; `EndCard` in the same cases as today.
6. Keep `GoLiveBar` and the `?fix=` opener working. No flyer card, no when/where/price cards, no "About" heading.

## CSS
Reuse `nightBody.css` classes (`.nb-root`, `.nb-add`, `.nb-chips`, `.nb-chip`). From the frozen mockup: chips gap 6px 4px,
margin-top 18px, each `flex:1 1 30%`, padding 8px 6px, 13px/600, 40px high, no wrap; add button 48px high, 15px/700.
If `.nb-*` differs from these, fix it for both pages.

## Test
Flag on, weekly event: timeline, add, five chips, four rows with values, the end link; a failed save from the session
sheet leaves it open. Flag off: unchanged. HTML entities in JSX, never raw Unicode punctuation.

Done: CI green. Commit, push, `[worker-done <ticket>]` in the last commit subject.
