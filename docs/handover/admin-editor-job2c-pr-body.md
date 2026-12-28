## Summary
- **Move several dates.** In All dates, Select now also offers Move, for events with picked dates only (never weekly or monthly). The sheet shows how many dates move, from and to which day, how many places are booked, and that booked people get an email. One more tap sends `occurrence.bulk_shift`. Afterwards it says how many people will be emailed and how many could not be.
- **Copy asks first.** Picking a date to copy from only reads and lists what will change. Only "Copy to this date" saves. It reads both dates again first, and asks again if the list has changed.
- A retry after a lost answer re-sends the very same write (same key and version), also after the list is closed and opened, so dates cannot move twice and nobody is emailed twice.
- `EditorV2.tsx` is untouched: Move is wired inside `DatesSheet.tsx`.
- The old test "no Move and no Put all back" asserted that Move did not exist. It now asserts no Move on weekly and monthly events, Move on picked dates, and still no Put all back.

Preview: no URL known to the worker; use the Vercel link for branch `claude/admin-editor-job2c`.

## Verified on real data
- Shapes surveyed: read-only counts on production, 2026-12-28. Upcoming dates by event type, status and repeat mode. Live repeating events: 21 weekly, 8 monthly, 13 with no rule, 1 picked dates; live courses: 2 picked dates. No live picked-dates event has more than 1 upcoming date today (one archived course has 6), so Move several has almost no live use yet. Also counted each date's own venue, flyer, description, link and price (0 upcoming dates have their own `passes`), and read the live server function for its refusals and reply.
- Checks run: typecheck, knip, dancer-area isolation and mojibake pass. All 2,195 tests in the v2 folder passed before the review fixes, and the full unit suite ran after them: 46,530 passed, 17 failed in 5 files. The same 17 fail on main in the same container (12 database contract tests, 5 in `integrityCouldNotRun`). `npm run lint` has 7 red links, the same 7 on main, `check:rpc-typing` among them. One code review round: 2 findings, both fixed.
- NOT verified: no real move or copy was sent, and no email was seen. `check:p3-refusal-reasons` cannot run here (also on main). The git hooks did not run on commit or push, because the files are not executable in this container; nothing was bypassed with a flag. CI has not been seen.

## Phone QA
- Sizes checked: 390x844 and 320x640, in Chromium, on a temporary page (not committed) showing the real `DateTools` and `DateCard` with made-up dates.
- Walked: select all, Move sheet, the "moved" line, and the Copy confirm list. Nothing spills sideways at either size.
- Not verified: the full editor signed in, a real phone, and the preview. The brief leaves the walk to the window before merge.
