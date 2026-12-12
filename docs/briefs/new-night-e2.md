# New event page, part E2: see, change and remove classes and parties (ledger row create-4-steps)

Size: 5 files, 400 lines
Repo 123constante/bachata-website, base main (must already contain part E1, `SheetGaps.tsx`). Branch `claude/new-night-e2`. Flag `organiserMatchCreate` (already exists) stays off.

## Why
"+ Add a class or party" saves a session into the draft, but the New event page shows nothing: the person cannot see, change or remove what they added.

## Design (frozen, 390x844, px exact)
Two spec files on this brief branch `brief/new-night-e2` (every element: box, font, colour, border, radius, padding, margin, gap). Fetch the branch, read them with git show, and build from these values, not from this description.
- `docs/briefs/new-night-e2-night-sessions.json`: the page with two sessions.
- `docs/briefs/new-night-e2-sheet-session-edit.json`: the sheet opened on an existing session.

## Inventory first
BEFORE building, write an inventory in the PR body (not a sixth file): every session field and state the draft can hold (`SessForm`, `model.ts`, flyer prefill, blank starting rows), and where each is shown or edited in this change, each with file:line, gaps listed.

## Files (only these, all under `src/modules/organiser/p3/new/`)
1. `SheetSession.tsx`: edit and remove an existing session; also export the new `NightTimeline` component from here.
2. `NewNightPage.tsx`: render the timeline above "+ Add a class or party"; open the sheet on the tapped session.
3. `newNightSheets.tsx`: pass which session is being edited; the sheet's dialog name is its visible title.
4. `newNight.css`: timeline and remove-button rules, scoped.
5. New `__tests__/newNightTimeline.test.tsx`.

## Behaviour (design source)
```js
const mins=t=>{const[h,m]=t.split(':').map(Number);return h*60+m};
// no end time: counts as one minute, so only a same-time start sits beside it
const span=s=>{const a=mins(s.start);if(!s.end)return[a,a+1];const b=mins(s.end);return[a,b>a?b:b+1440]};
// block: title; small line "to 9pm" or "till late", plus " · <level>" when set; people as pills
// min-height: Math.min(128, Math.max(80, (b-a)*1.2)) px; Party has its own colour
// sessions sorted by start; a session starting before the current group's latest end joins that row, side by side
// each row: start time on the left ("8pm"); a last line shows the latest end, or "late" if the last session has no end
```
- Times after midnight must sort after the evening they belong to (the existing `06:00` rule in `endsBeforeStart`).
- Blank starting rows nobody touched (`untouched` in `SheetSession.tsx`) are not shown. A touched session without a start time (flyer prefill) is shown with no time and can be opened and given one; never hide something that will be saved.
- Format times with an existing helper; do not write a second one if one exists.
- Tapping a block opens the same sheet filled with that session. Heading = the session's title. Main button "Done" (the add sheet keeps "Add it"). "Remove this one" below it removes only that session. Close discards edits.
- Editing must change the tapped session only, whatever the sorted order, and keep fields the sheet does not show (for example the room).
- Same checks as adding (start needed, end before start, end needed, `everyAdd`), with the typed input kept on any problem.
- While saving (`busy`), blocks cannot be opened and an open sheet closes, as other sheets do today.

## Tests
No sessions shows no timeline; blank starting rows stay hidden; sort order including past midnight; overlapping sessions share a row; tap opens the right session; Done changes only it and keeps unshown fields; Remove removes only it; Close changes nothing; busy blocks opening. Flag off: nothing changes.

## Rules
HTML entities in JSX. Font stack says `"Inter Variable"`. px sizes. 44px minimum tap targets. No density-excluded files, no `ui/dialog.tsx`. PR body from the template; both body check scripts exit 0.
