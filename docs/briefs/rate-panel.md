# Rate panel: one question at a time (ledger rows to add: rate-panel-1 before tap, rate-panel-2 after tap)

Size: 5 files, 300 lines
Repo 123constante/bachata-website, base main. Behind a NEW flag, off.

Owner-approved mockup "Look 2A fixed". The live Nights "Went out lately?" list (RateList) becomes ONE blue panel: one unrated event, a question, 3 answers, Skip, "n of N". Flag off = the live list, untouched.

## Spec (frozen, px exact)
`docs/briefs/rate-panel/panel.json` on this brief branch (`brief/rate-panel`). Fetch that branch and read the file. Build from those values, not from this description.

## Inventory first
BEFORE building, write INVENTORY.md (in the PR body, not a sixth file): every field, state and option of the live rate list from `RateList.tsx`, `heldRatings.ts`, `NightsScreen.tsx`, `NightsOff.tsx` and the admin app if it has a matching screen, each with file:line, GAPs listed. End it with a coverage count (items found, built in the panel, left as live, GAP).

## Files (only these)
1. `src/modules/dancer-app/screens/nights/heldRatings.ts`: add `export const RATE_PANEL_ENABLED = import.meta.env.VITE_ENABLE_RATE_PANEL === 'true'` beside `DANCER_RATE_ENABLED`, same style.
2. `src/modules/dancer-app/screens/nights/RateList.tsx`: reuse `loadWeek`, `merge`, `tap`, `dropHeld`, `rowState` and every status branch (loading, error, no city, empty week). Only the `<ul className="rl-list">` render is swapped for `<RatePanel/>` when the flag is on; flag off leaves the live JSX byte for byte. The intro card (`hasPast` true) is unchanged.
3. New `RatePanel.tsx` (same folder): props = rows, `mine`, `rowState`, `tap`, weeks, `showMore`, `more`. Shows the first unrated, unskipped event (rows are name-sorted already). Track the current event BY ID, not index (merge re-sorts on "Show earlier events"; the count must not jump). "n of N": N = rows loaded and unrated or skipped; n = position of current among them. Skip = local state set of ids, per visit, nothing stored. Tap = call `tap(id, value)`; the answer turns gold while `rowState.saving`; advance only when `mine[id]` is set (saved or held). Failure: stay on the same event, show the live `rl-msg rl-bad` text ("Couldn't save your answer. Please try again."), answers stay tappable. Held: show the live held message with the "Finish my profile" link under the panel, then the queue advances. Own event: live message, Skip still works. When the queue is empty and weeks < MAX_WEEKS: a "Show earlier events" button (calls `showMore`).
4. `rateList.css`: add rules for the panel, every selector scoped under `.dancer-app[data-look="poster"] .rp`, values from panel.json.
5. New test `src/modules/dancer-app/screens/__tests__/dancerRatePanel.test.tsx`: flag on, via both NightsScreen (no upcoming, no past) and NightsOff (`hasPast={false}`): panel shows first unrated event; answer calls `rate_series_level_p5_v1` with `strong` for Advanced; advances; Skip advances without saving; save fail stays; held advances; all rated shows "All rated. Thanks." only after at least one was rated; empty week keeps "No events to rate that week."; signed-out renders nothing; flag off renders the old list (`rate-row` testids). Do not edit `dancerRateList.test.tsx` or `dancerRateHome.test.tsx`.

## Words
"Advanced" is this panel's word only. Do NOT change LEVEL_OPTIONS or `levelLabel`; the stored value stays `strong`. Entities in JSX (`&rsquo;`), no raw unicode punctuation (S8 guard: use `’` escapes in tests). Explicit px sizes (html font-size is about 13.5px on phones).

## Do not
No database work. No colours outside panel.json. Do not touch Home `RateInvite`.

## Done
PR body: "Verified on real data" block (shapes: 0 unrated, 1, many, week 1 empty, held). CI green.
