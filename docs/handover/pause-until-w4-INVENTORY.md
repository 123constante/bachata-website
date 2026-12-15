# pause-until W4 INVENTORY (public paused banner)

| # | Item | Where | State |
|---|------|-------|-------|
| 1 | Title "On hiatus — no upcoming dates" | EventPausedBanner.tsx (title div) | unchanged |
| 2 | Sub-line "Check back later or follow the organiser for updates." | EventPausedBanner.tsx | kept for flag off / back_on null, missing, past, bad string |
| 3 | PAUSED badge | EventPausedBanner.tsx | unchanged (spec "On hiatus · PAUSED") |
| 4 | "Back on <Wed 20 Jan>." (no year within this London year) | EventPausedBanner.tsx `backOnLabel` | NEW, behind flags.pauseUntil |
| 5 | Banner slot, one sticky wrapper, stacking | BentoPage.tsx lifecycleBanners (~L795-812) | unchanged; only the `backOn` prop added |
| 6 | lifecycleBanners ordering (cancelled / paused) | lifecycleBanner.ts | unchanged |
| 7 | isPaused | buildEventPageModel.ts (page.isPaused) | unchanged; page.backOn added (null unless paused) |
| 8 | back_on in snapshot | useEventPageQuery.ts parser, types.ts, eventRpcs.ts EventSnapshot | NEW field, asString as-stored |
| 9 | SEO policy / JSON-LD paused (no Event node) | eventPageSeoPolicy | untouched: date is visible text only |
| 10 | Past-dates line (spec note) | existing date blocks (dates hidden when paused) | not changed; GAP: not re-checked in a browser |
| 11 | Contract test | src/__tests__/eventPageContract.test.ts | `backOn` added to REQUIRED_EVENT_FIELDS |

Today's date (back_on == today) shows "Back on <today>." (past = strictly before London today).

Coverage: 11 items, 10 covered, 1 GAP (#10).
