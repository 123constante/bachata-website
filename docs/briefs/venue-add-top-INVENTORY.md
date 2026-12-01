# INVENTORY: new-event VenueSheet (venue-add-top, slice 1)

Source: `src/modules/organiser/p3/new/sheets.tsx` on main (`VenueSheet`, lines 23-83).
"Flag on" = `venueAddEnabled() && venueAddTopEnabled()`. Flag off = unchanged.

| # | State / control | Today (file:line) | Flag on |
|---|---|---|---|
| 1 | Loading | sheets.tsx:32 StateCard `p3-new-venue-loading` | Same card; add button NOT shown while loading |
| 2 | Error | sheets.tsx:33-39 StateCard `p3-new-venue-error` + Retry | Same card; add button shown above it |
| 3 | Empty list, empty term | sheets.tsx:40-47 card "No venues listed" + body + add button + Help | Keeps today's card minus its inner add button (button now at top); Help stays |
| 4 | Matches | sheets.tsx:50-63 `p3-new-venue-list` | Same list; add button above it, words "+ Add a new venue" |
| 5 | No match, typed term | sheets.tsx:40-47 card with `COPY.venueNone`, body, add button, Help | ONE line `No venue called <b>term</b>.` (`p3-new-venue-none`); button above says "+ Add term" |
| 6 | Save in flight | sheets.tsx:28,30 button disabled, "Saving your last venue…" | Same disabled + words, at the top |
| 7 | Add button | sheets.tsx:30 (in no-match card :45 and after list :78), text "Not listed? Add it", testid `p3-new-venue-add` | Shared `AddVenueButton`, directly under search input, testid kept |
| 8 | List rows | sheets.tsx:52-61 | Unchanged |
| 9 | Skip for now + note | sheets.tsx:79-80 | Unchanged |
| 10 | Help link | sheets.tsx:46 `p3-new-venue-help` (no-match card) | Dropped in the typed no-match state (brief); kept in the empty-term card |

GAPS the brief misses: none blocking. Note: with the add flag on and no term in error state the button opens VenueAddSheet with empty query (fine).

Coverage: 10 of 10 states covered.

# INVENTORY: edit-event WhereSheet (venue-add-top, slice 2)

Source: `src/modules/organiser/p3/v2/WhereSheet.tsx` on main (61 lines). Callers: `NightCard.tsx:232` (mode night), `EveryBody.tsx:308` (mode usual). Mode `oneOff` exists in the `SheetMode` type but no caller renders WhereSheet with it (OneOffBody imports only `savedLabel`).
"Flag on" = `venueAddEnabled() && venueAddTopEnabled()`. Flag off = today's render, unchanged.

| # | State / control | Today (file:line) | Flag on |
|---|---|---|---|
| 1 | Search input `wh-q` | WhereSheet.tsx:36 | Unchanged; text kept across open/close of the add sheet |
| 2 | Loading | :37 hint `W.loading` | Same hint; add button NOT shown while loading |
| 3 | Error | none (no error state: data undefined -> blank body) | Add button shown alone (GAP below) |
| 4 | Rows card `where-rows` | :39-47 | Same; add button `where-add` sits above it |
| 5 | Current venue row "Now" | :46, pick :31 closes without a save | Unchanged; a new/nearby pick equal to current also just closes |
| 6 | No match | :49 `W.noMatch` | `No venue called <b>q</b>.` (`where-none`); button says "+ Add q" |
| 7 | Disabled `where-add-soon` row | :50-52 | Removed |
| 8 | Back to usual venue `where-back` | :55-57 (night + changed + onBack) | Unchanged |
| 9 | Save in flight | none | Shared button disabled, "Saving your last venue..." |
| 10 | Add tap | none | Renders `VenueAddSheet` (initialQuery = trimmed q); listed pick -> `pick(id)`; new/nearby -> `onSave(id, { city_name })` |

GAPS: (a) the Where sheet has no venues-error card on main and this slice does not add one (out of brief scope); with the flag on the add button still shows so the organiser is not stuck. (b) City bug from the brief fixed: `venueListFor` in WhereSheet.tsx feeds `venueOverridePatch` the picked city for a just-added/nearby venue in both callers.

Coverage: 10 of 10 states covered (tests: `p3/v2/__tests__/venueAddTopWhere.test.tsx`).
