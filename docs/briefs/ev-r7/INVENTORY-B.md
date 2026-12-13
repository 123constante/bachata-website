# INVENTORY-B: when the "Last night" note shows

Rule, one place: `lastNightOf` (MatchStates.tsx). Grouping: `useEndingSeries` + `isSeries` (R4EventsMatch.tsx).
Shown only with flag `organiserMatchEventPage`; flag off nothing is read or drawn.
The note needs: series `lifecycle_status` live, `format` recurring, weekly rule, interval 1, exactly one weekday,
`end.kind` until_date, `until_date` today or later, and the last rule weekday on or before `until_date` not before today.
Coming nights (0 / 1 / many) no longer matter: a live weekly series with such an end date is drawn as a series
(chip, note, tiles) even with one or no coming night.

| # | Shape (format / lifecycle / rule / end) | Coming | Note | Label | Where |
|---|---|---|---|---|---|
| 1 | recurring / live / weekly x1 / every week / until Fri, rule Fri | many | shown | Fri (until) | MatchStates lastNightOf, test "many" |
| 2 | same | 1 | shown (was hidden) | Fri | R4EventsMatch isSeries via `ending`, test "1 coming" |
| 3 | same | 0, until today | shown (was hidden) | Fri today | test "0 coming" |
| 4 | rule Thu, until Fri (prod shape) | 1 | shown | Thu (was Fri) | lastNightOf, test "Thursday rule" |
| 5 | rule Thu, until Fri that is today | 0 | hidden: the last Thursday is past | none | lastNightOf `last < today` |
| 6 | until_date in the past | any | hidden | none | lastNightOf |
| 7 | end none / after_count | any | hidden | none | lastNightOf |
| 8 | paused | any | hidden (was shown) | none | lastNightOf lifecycle |
| 9 | draft / in review / rejected | any | hidden (was shown) | none | lastNightOf lifecycle; weeklyIds also filters on live |
| 10 | ended / archived | any | hidden (finished block, or not listed) | none | `fin`, `finShown`, ownerWeeklyRule |
| 11 | interval 2, monthly, custom | any | hidden | none | ownerWeeklyRule |
| 12 | two or more weekdays | any | hidden | none | ownerWeeklyRule |
| 13 | course / festival / one-off | any | hidden | none | ownerWeeklyRule (format) |
| 14 | live weekly series that is not the chosen chip | any | hidden until its chip is chosen | none | `head === cur` |

Coverage: 14 shapes, 12 table-driven in `lastNote.flag.test.tsx` (rows 1-9, 11-13 by shape list; 6, 7 included), 10 and 14 by existing tests of the Finished block and chips.
Each new case failed on the old code except those that already hid the note.

GAPs:
- A series the home read lists but whose workspace read fails is drawn by the old count rule (no note, no regression).
- Weekly live series with an end date cost one extra workspace read each on My events (same cache key the note and the event page use).
- Prod shape survey not run from this worker (no Supabase read made); the two prod series are rows 2/3/4 above, from docs/review/3114-r1.md.
