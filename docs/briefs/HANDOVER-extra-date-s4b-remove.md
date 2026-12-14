# Handover: extra date S4b, remove an added date (flag organiserExtraDate, off)

Branch claude/extra-date-s4b-remove. Done: all six behaviours of the brief.

## Step 0 inventory: states of the night page cancel area (NightCancelArea, CancelNight.tsx)
Flag organiserMatchEventPage = "wide". Added date = added_by_hand, weekly, flag organiserExtraDate on.

| # | State | Where | Plain date | Added date |
|---|---|---|---|---|
| 1 | event cancelled | CancelNight.tsx `if (eventCancelled)` | line only | same, no link, no note |
| 2 | series ended, wide | NightCancelled passes noButtons; `if (noButtons)` | cancelled line or nothing | same, no link (removable is false when ended) |
| 3 | series ended, not wide | NightCard has no noButtons; removeExtraFor forces removable false | normal buttons | no link; no note either (cancelOnly needs a live series) |
| 4 | night cancelled, wide | `wide && !noButtons && nightCancelled` | "This date is cancelled." + Put back | same + link when removable |
| 5 | night cancelled, not wide | `nightCancelled ?` branch | Bring back + line | same + link when removable |
| 6 | live night, wide | final branch, cancelLabel text link | Cancel link | removable: link instead; removable false: note above the same Cancel link |
| 7 | live night, not wide | final branch, red button (NightCard, no cancelLabel) | red Cancel button | removable: link instead; removable false: note above the same red button |

Coverage: 7 of 7 states. Undefined removable, not added by hand, or flag off: no provider or no note, today's screen.

## Files
RemoveExtra.tsx (context, link, sheet, note, removeExtraFor), removeExtra.css, CancelNight.tsx (reads the context), EditorV2.tsx (provider around the night slot), __tests__/removeExtra.test.tsx.
One extra edit, beyond the brief list: events/__tests__/moveNotRemove.matrix.test.ts pinned "series.remove_date appears only in seriesCommands.ts". It now also allows RemoveExtra.tsx (the brief's required sender).

## Notes
- Remove is offered only when server removable === true AND date >= today AND series not ended/cancelled.
- The brief's `tsc -p .` checks nothing here (tsconfig.json has no files); used `tsc -p tsconfig.app.json`.

## Not done
- No browser walk at 390x844 (no prod-shaped data or flag-on build in this sandbox).
