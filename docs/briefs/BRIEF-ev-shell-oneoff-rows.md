# ev-shell: one-off event rows and "Pause or end it" on the new event page

Size: 5 files, 400 lines. Flag `organiserMatchEventPage` (off); flag off keeps today's DOM and words.
Never run `gh api`. Paths under `src/modules/organiser/p3/v2`.
Files: `OneOffBody.tsx`, `NightBody.tsx`, `nightBody.css`, `EditorV2.tsx`, one new test.

Today, with the flag on, a one-off event has no Name / Date / Music / Organisers and no way to pause or end it.

## Order on the page (one-off, flag on)
timeline, add button, chips, hub (NightHub), **four rows**, the two existing quiet links, cancel line, **"Pause or end it"**.
`NightBody` takes the rows after the hub as children, and a new `after` slot rendered below `NightCancelArea`.

## Rows
Export `OneOffRows` from `OneOffBody.tsx`. It and `OneOffBody` must share ONE copy of the save code
(`send`, `saveOrgs`, organiser names query): move it into a small hook in the same file.
Also export the row button itself (`FactRow`); the Every view will reuse it next.

| Row | Value | Tap opens |
|---|---|---|
| Name | series name | `NameSheet` (same save as OneOffBody) |
| Date | "Saturday 19 December" (no year) from the picked date | `WhenSheet` with `oneOff`, same props as `NightCard.tsx` passes it |
| Music | "Bachata, Sensual", or the existing none-yet word | `MusicSheet` |
| Organisers | page names, same fallback as OneOffBody | `OrgSheet` |

A sheet closes only when its save returns ok, so typed input survives a failed save.

## Exact CSS (from the frozen mockup; use px, not rem)
Row: flex, align-items center, gap 10px, width 100%, min-height 56px, padding 8px 0, border 0 except
border-bottom 1px solid #e8e2dc, background none, text-align left, color #1d0a03.
Label: block, 12px/400 #6b5f57, line-height 16.2px. Value: 15px/600, line-height 19px, overflow-wrap anywhere.
Label and value sit in one column that takes the free width. Chevron "&rsaquo;": 20px/400 #6b5f57.
No card, shadow or raised box round the rows. No heading above them.

## "Pause or end it"
Render `<EventStatus ws={ws} weekly={false} .../>` (from `useEventStatus.tsx`) under the same condition
`OneOffBody.tsx` uses for it today (not a draft, series lifecycle `live`). It draws its own link and sheets; do not restyle it.

## Weekly events
Unchanged: no rows, no one-off link on a weekly night or on the Every tab.

## Test
Flag on, one-off: four rows in order with values; rows come after the hub and before the cancel line; the pause link
comes after the cancel line; a failed name save leaves the sheet open with the typed text. Weekly night: no rows.
Flag off: unchanged. Use HTML entities in JSX, never raw Unicode punctuation.

Done: CI green. Commit, push, `[worker-done <ticket>]` in the last commit subject.
