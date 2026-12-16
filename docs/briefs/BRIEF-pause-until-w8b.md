# BRIEF: Pause until a date, Website slice W8b (blocked list with a ticket-only date; Push back sends after_current)

Brief-version: 1
Design: https://claude.ai/artifact/SWMpAshV7Uce2xm38kaEBR (mockup v6, the blocked sheet; only the row wording for a ticket-only date is new)
Size: 4 files, about 200 lines
Repo: 123constante/bachata-website. Base: origin/main AFTER admin M2 is applied to prod and W8a is merged. Branch claude/pause-until-w8b, one PR. Push and report. Never merge or approve.
Plan source: plans/MONEY-GAPS-pause-until.md. Behind the EXISTING switch flags.pauseUntil (OFF = byte-for-byte today). Owner clicks 2026-12-16: a pause with presold day tickets on a date that has no night row is REFUSED until refunded.
Look-only text change inside an already-accepted screen: keep the existing blocked-sheet layout, only the row wording differs.

DO:
1. src/modules/organiser/p3/data/pauseError.ts parseNights: accept occurrence_id null (today a non-string makes the whole answer kind 'other'). Type becomes { date: string; occurrenceId: string | null }. Update every consumer (grep for `occurrenceId` and `nights` in the pause screens).
2. In the blocked list, a row with occurrenceId null shows the date and the words "Day tickets sold for this date" (use the copy file the screen already uses, no new raw strings in JSX; HTML entities for punctuation) and links to the tickets screen of the series, not to a date. A row with an id behaves as today.
3. Push back (PausedCard `push` true): the set_back_on command also sends after_current: true (payload key added by admin M2). Change the date (push false) never sends it. If the server answers back_on_not_after_old, map it to kind 'date' (existing wording).
4. Tests: pauseError.test.ts (null id parsed; mixed list; malformed still 'other'; back_on_not_after_old -> 'date'); blocked-sheet render with a null row (date shown, link target is tickets); command payload for push vs change.

FAILURE LIST (tested): list of only null rows; 100 rows; duplicate dates; null id with a missing date (kind 'other'); switch off.

Handover docs/handover/pause-until-w8b.md with Verified / Not verified.

## Files
- src/modules/organiser/p3/data/pauseError.ts
- the blocked-sheet component and its copy file (find by grep; max 2 files)
- src/modules/organiser/p3/data/__tests__/pauseError.test.ts
- docs/handover/pause-until-w8b.md
