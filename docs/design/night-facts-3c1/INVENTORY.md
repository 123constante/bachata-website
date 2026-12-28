# Night facts 3c job 1: every organiser venue writer

Read on main at 1abbc25. "Asks" = `useVenueChange` (`p3/v2/VenueChange.tsx`) before the save, `offerFlyer` after it.
"Sends" = `acknowledge_people: true` beside the payload. It is added in one place, `envelope()` in
`shared/seriesCommands.ts`, which every command goes through, Undo included. The one other door,
`series_scoped_change_p5`, adds it in `buildScopedEnvelope` (`p3/data/scopeAsk.ts`).

| Writer | Screen | Command | Coverage |
|---|---|---|---|
| `EveryBody` saveVenue | Event page, Every tab, and a one-off event | `series.upsert` | asks + sends |
| `EveryBody` with "move them too" (`ownVenueSteps`) | same | one batch: `series.upsert` + `set_override` per date | asks + sends (each command) |
| `NightBody` saveVenue, one date | Event page, one night | `occurrence.set_override` | asks + sends |
| `NightBody` saveVenue, event level (`venueToEvent`) | same, a draft or one-date event | `series.upsert`, plus `set_override` when the date had its own | asks + sends |
| `NightBody` back to the usual venue (`NightCard` `backToUsualStep` "where") | same | `occurrence.set_override` nulls | asks + sends |
| `NightChanged` "Undo the changes to this date" | same | `occurrence.set_override` nulls | asks (`saveUndo` in `NightBody`) + sends |
| Toast Undo (`editorModel` `inverseOf`) | same | the same kind with the old values | sends only: the organiser was asked for the change it takes back |
| `DateSheet` Where, back to usual, back to normal | All dates | `occurrence.set_override` (`data/dates.ts`) | asks + sends |
| `useFormVenue` plain save | Details, Edit night (`R4EditNight`) | `series.upsert` (`data/details.ts` `detailsPlan`) | asks + sends |
| `useFormVenue` with "move them too" | same | one batch | asks + sends (each command) |
| `useFormVenue` scopedSend, "Which dates?" | same | `series_scoped_change_p5` | asks + sends |
| `p3/new` drafts (`useCreateSave`) | New event | `series.upsert` | sends only, not asked: an unpublished draft, nobody holds a place |
| `AddDateForm`, `shared/addDate.ts` | Add a date | `set_override` on the new date, own RPC | left as it is: a new date has no holders |
| `events/eventModel.ts` `venueCommand` | none | `series.upsert` | not a writer: nothing imports it |
| `flows/change/changeModel.ts` `copyPatches` | none | none | not a writer: only its test imports it |
| `editorModel.ts` `writePlan` | none | `set_override` | not a writer: only its tests import it |
| `organiser_undo_last_change_v1` | server side | none sent from here | handled by the admin repo |

`occurrence.save_date` and `series.apply_forward_from` have no sender in this repo. `envelope()` already covers both, so the
first sender gets the flag; its screen must still ask.
