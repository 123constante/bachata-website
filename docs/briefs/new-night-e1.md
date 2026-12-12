# New event page, part E1: Go live checklist + flyer upload (ledger row create-4-steps)

Size: 5 files, 400 lines
Repo 123constante/bachata-website, base main. Branch `claude/new-night-e`. Flag `organiserMatchCreate` (already exists) stays off.

## Design (frozen mockup, 390x844, px exact)
`docs/briefs/new-night/golive-gaps.json` on this brief branch `brief/new-night-e` (every element: box, font, colour, border, radius, padding, margin, gap). Fetch that branch and read the file with git show. Build from these values, not from this description.

## Inventory first
BEFORE building, write INVENTORY.md (in the PR body, not a sixth file): every field, state and option that go-live checks, from the admin app, the current Website (`CreateStepsV2.tsx`, `useCreateSave.ts`, `model.ts`, `sheetsD.tsx`) and the public event page, each with file:line, GAPs listed. End with a coverage count.

## Files (only these, all under `src/modules/organiser/p3/new/`)
1. New `SheetGaps.tsx`: a pure `gaps(draft, hasCover)` function and the sheet.
2. `newNightSheets.tsx`: register `gaps`; give it a way to open another sheet.
3. `NewNightPage.tsx`: Go live and the flyer.
4. `newNight.css`: the sheet rules, scoped, only if the existing sheet classes cannot reach the spec values.
5. New `__tests__/newNightGaps.test.tsx`.

## Behaviour (mockup source)
```js
const gaps=()=>[
  !n.name.trim()&&['name','Add a name'],
  !n.date&&['date','Add a date'],
  !n.s.length&&['session','Add a class or party'],
  !n.place&&['place','Add the venue'],
  !paid()&&['price','Say how dancers pay'],
  !n.pics.length&&['flyer','Add a flyer']].filter(Boolean);
function list(){
  const g=gaps();
  sheet(`${g.length} thing${g.length>1?'s':''} left`,`<div>${g.map(([f,l])=>`<button class="row" data-f="${f}"><span><b>${l}</b></span><i>&rsaquo;</i></button>`).join('')}</div><p class="why">Everything you have done is saved.</p>`);
}
// Go live: gaps -> list(); else go live
```
- Map each mockup condition to the real `CreateDraft` fields in `model.ts`. A blank starting session row nobody touched counts as no class or party. `paid` is true for any way to pay the Tickets sheet (`sheetsD.tsx`) can write. A flyer is the file from `heldCover(seriesId)`.
- Go live with gaps opens the checklist; a row opens that sheet. With no gaps it calls the existing `save.run(true)` (see `useCreateSave.ts` and how `CreateStepsV2.tsx` calls it). No new save code and no new command.
- While saving, the Go live button is disabled. A refused or failed go-live must be visible on this page with the server's words, using the same mapping the wizard uses (never a second copy of the words); nothing typed is lost.
- "Everything you have done is saved." is shown only when that is true (server row exists and no failed save). Otherwise leave the line out.
- Flyer: today `NewNightPage` passes a `cover` that is always null, so a picked flyer is never uploaded. Pass `heldCover(live.seriesId)` to `useCreateSave`.

## Tests
Each gap and its sheet; count words "1 thing left" / "2 things left"; no gaps calls go-live once; refused go-live shows its words; the flyer file reaches `useCreateSave` as the cover. Run the flyer test against the old code first. Flag off: wizard unchanged.

## Rules
HTML entities in JSX. Font stack says `"Inter Variable"`. px sizes. 44px minimum tap targets. No density-excluded files, no `ui/dialog.tsx`. PR body from the template; both body check scripts exit 0.
