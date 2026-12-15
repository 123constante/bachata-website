# Handover: new-night-b fix round 2

Flag `organiserMatchCreate` stays off. Files: NewNightPage.tsx, sheetsNameDate.tsx, sheetsB.css, newNight.css, __tests__/newNightSheetsB.test.tsx.

## Done
1. Walk differences set to the spec JSON values: nbsp after the back chevron; row `border-bottom` 1px rgb(232,226,220); sheet title `b` pinned to 700 (`b` inside a 700 header computed to 900); Close link and chips are 40px high (spec) with a 44px `::after` touch area (they were 44px, which pushed sheets 4 to 12px up); placeholder rgb(117,117,117) at full opacity; Description header `border-bottom` line (57px header = 56 + 1).
2. One-date switch: no website collapse command exists (`series.collapse_to_one_off` appears only as error copy), so CHOSEN: once `draft.created` and the draft repeats, the "One event" chip is disabled with the visible reason "A saved repeating event cannot go back to one date. Start a new event for that." Server refuses repeating to one date (`format_needs_collapse`), so no sync can send it. One date to weekly: the sync's `series.upsert` carries `format: 'recurring'`; the server's own `format_*` refusal messages show the upsert handler handles `format` changes on existing rows, so this direction is expected to be accepted. Not provable from this repo.
Tests: sent payload format for both directions, chip disabled for weekly/monthly/other_dates (3 fail on old code), still enabled before the server row exists.

## Not done
Spec box positions were reasoned from the spec JSON, not measured in a browser (see PR body).
