## Summary
When the month failed to load (or the phone had no signal), the calendar said "No events found" and offered "Clear filters". It now says the load failed and offers **Try again**.

- **B4**: one shared check, `loadFailure`, tells failed / no signal / empty apart. It is used by the Parties and Classes calendar, the day sheet, the home Calendar tab, the home feed, and the "this week" lists on `/parties` and `/classes`. The look is the existing `RetryNotice`, moved to its own file, with a 44px button. A failed refetch keeps the events already on screen.
- **B5**: the day sheet opens on the calendar's current tab. A tab picked inside the sheet is kept while stepping to the next or previous day, and forgotten on close. The brief suggested resetting on every day change; that would undo the person's choice at each step.
- **B63 is NOT in this PR.** `check:dancer-area-isolation` refuses a PR that changes `src/modules/dancer-app/` together with calendar files. The finished, tested fix is `docs/handover/hunt-failed-calendar-b63.patch`; it needs its own PR.

Calendar files: B4 and B5 behaviour only, no density or layout change.

## Six situations
- Signed out: the calendar is public, same behaviour.
- No signal: "No signal" with Try again, same address; it also loads by itself when the signal returns.
- Reload or back: the read runs again.
- Second save: n/a, nothing is saved.
- Account type: B63 only, see above.
- Off or not loaded: this PR.

## Verified on real data
- Shapes surveyed: read-only counts from `get_calendar_events_v2`, Dec 2026 to Feb 2027. London: 112, 96 and 105 rows a month, class-only 20/10/11, party-only 6/4/9, both 86/82/85, cancelled 22/1/0. Bristol: 1, 2 and 10 rows. Days with only a class exist, which is the B5 case; near-empty months exist, so a real empty state still matters.
- Checks run: new table test (6 screens x failed and no signal, retry, real empty month, failed refetch, day sheet tab), run against the unfixed code first, where the B4 failed-load and B5 cases failed; tsc 0 errors; knip, mojibake and dancer-area isolation pass; production build passes; browser walk below.
- NOT verified: the live site or a real phone; the pages against live production data in a browser (the walk used mocked replies shaped like production); the home feed's no-signal state in a browser (unit-tested helper only). `/code-review` was not run.

## Phone QA
- Sizes checked: 390x844 and 320x640
- Walked: `/city/london-gb/parties` and `/city/london-gb/classes` with the calendar read failing: Try again shows, 44px tall, no false empty text, nothing spills sideways. Then on Parties: next month, Classes tab, tap the 14th; the sheet opens on Classes and lists the class.
- Not verified: real device, iOS Safari, the home Calendar tab in a browser (unit-tested).

## Notes for the reviewer
- `RetryNotice` is a new shared chunk: one more first-load request on home, `/tonight`, `/parties` and `/classes`. `check:bundle-budget` already fails on unmodified `main`.
- `BachataWeekend` and `BachataWeekday` can still show a false empty list if a browser re-read fails after midnight; left out for the size cap.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiBBhFLNMz2grNiohWD
