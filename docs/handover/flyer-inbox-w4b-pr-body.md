## Summary
The flyer inbox can now pause an event from an "Off until ..." flyer, and add a date the calendar does not have, with the flyer as its picture. It also fixes two guest-save bugs and one cancel-card nit.

- **Off until:** lists the nights that would be off and pauses until the day on the flyer. Nobody is emailed. No red button, and a reason, when the event is already paused, ended, a one-off, festival or course, or when the day has passed or is over a year away.
- **People have booked:** the server's dates are named, the card stays, and nothing is retried by itself.
- **Add a date:** adds the day with this picture only. If the answer is lost, or closing the flyer fails, the next tap uses the same key, so no second date is added.
- **P929:** saying DJ or Teacher no longer unticks a date.
- **P930:** a replaced guest goes only from the session the new guest joins.
- **Nit:** a one-off that has started or is paused has no red button. It uses the event page's own rule (`canCancelOneOff`).

Please read before merging:
- **Not in the drawing:** "Not this event?" on the Off card (a wrong match could otherwise only be binned), "Open the event" after a refusal, the words sent with the flyer, and "Close this flyer" when only that step is left.
- **A day that was taken off the calendar earlier** counts as missing, so this can add it back.
- **Limits:** the server does not apply its 30, 10 and 12-month limits to admins. The refusals are worded in case it does.
- **"A newer flyer" line** is shown. It looks only at the first 50 open flyers, which the card already loads.
- **Older tests changed:** two picture tests used a flyer with a missing date on a live event, which now gets the new card. They use a paused event now and check the same words. The stand-in server now returns the event's status and dates, as the real one does.
- **Size:** 15 files, about 800 added lines, plus two handover documents.

**Trace to the live page (read from code and live function source, no real save made)**
- Pause: `series.set_lifecycle` writes the status, and the day to `series_pause_return_v1`. The event page calls `event_view_p5`; its `_event_view_snapshot_compat_v1` reads that table; `useEventPageQuery` takes `back_on`; `buildEventPageModel` sets `isPaused` and `backOn`; `BentoPage` shows them. The day itself shows only where the `pauseUntil` flag (`VITE_ENABLE_PAUSE_UNTIL`) is on.
- New date's picture: `owner_add_date_v1` adds the date and its `cover_image_url` override in one transaction. The same snapshot function and `get_calendar_events_v2` read the date's own cover, and `useEventPageQuery` uses it as the picture.

## Verified on real data
- Shapes surveyed: read-only on production, 31 December 2026, counts only. Live events: 31 weekly or monthly with a rule (0 to 53 coming dates), 13 with dates picked by hand (11 have no coming date), 7 festivals, 2 courses, 1 one-off; 1 paused event with no back-on day. One flyer card, with no pause day. Live source read for `owner_add_date_v1`, `flyer_inbox_apply_v1`, `flyer_inbox_match_v1`, the add-date, lifecycle and pause functions. An admin may add a date to any event.
- Checks run: 548 tests in the flyer-inbox folder; the phone walk below; the table below. The P929 and P930 tests fail on the old code (3 red) and pass here.
- NOT verified: a real pause or added date on production (access was read-only); a real "off until" flyer (there is none yet); an independent review; the preview; CI.

| CI job | Step | Result here |
|---|---|---|
| unit-tests | `test:unit` | 49,179 pass, 17 fail in 5 files this PR does not touch; the same 17 fail on `main` (126108fab, run today) |
| unit-tests | dancer isolation | pass |
| typecheck | `tsc --noEmit -p .` | pass; with `tsconfig.app.json`, no error in the changed files |
| typecheck | `check:rpc-typing`, `check:wallclock-brand` | red, same output as `main` |
| knip-guard | `check-knip.mjs` | pass |
| architecture-guard | integrity, legacy tables, legacy RPCs, image widths, artifact policy, P3 specs, mojibake, going RPCs | pass |
| architecture-guard | `lint:architecture`, `check:images` | red, same output as `main` |
| architecture-guard | `check:onboarding-write-doors` | red, the same findings as `main` (one line number moved) |
| architecture-guard | `check:p3-refusal-reasons` | cannot run here, the same on `main` |
| architecture-guard | plan hygiene, `prove:entry-point`, self-tests | not run |
| perf-budget, e2e-smoke, seo-check | all | not run |
| git hooks | pre-commit, pre-push | did not run: git skipped them here because the files are not marked executable |

Build rules:
1. Saves: "two taps: one pause, nothing else sent", "two taps: one date, with the picture only", "paused by someone else meanwhile", "the event changed meanwhile", "saved on another phone, and a lost answer", "the answer is lost after it was added".
2. Date changes: writes `event_occurrence_p5`, its override, `event_series_p5` and `series_pause_return_v1`, only through the existing server functions. "someone else added it meanwhile", "a one-off that is paused, or has started".
3. Loading, error, offline: "the event does not load", "no signal", "the picture cannot be read".
4. Shapes: the tables in `pausePlan.test.ts` and `addDatePlan.test.ts` (none, cancelled, passed, today, far, 120 dates, London midnight, the clock-change week).
5. Changed words: `stageOf`, `planNight` and `guestView` callers and tests checked; "say paused" is now "say paused but not until when".
6. Typed input: "closing the flyer fails: kept through a reload"; nothing is typed on these cards.
7. n/a: no guard changed.

## Phone QA
- Sizes checked: 390x844 and 320x640, dev build in Chromium with a stand-in server
- Walked: pause with a picture and with words only, pause refused for bookings, already paused, add a date with a newer flyer waiting, closing the flyer failing, then a reload and closing it. Nothing spills sideways and every button is at least 44px.
- Not verified: a real phone, real flyers, the preview (its address could not be read from here), sign-in and return (covered by a test only)

Prototype checklist:
- [x] Off until
- [x] Add a date

| Button | Destination | Prototype/OLD |
|---|---|---|
| Pause until ... | saves, then the next card or the list | prototype |
| It is not off | bins, then the next card or the list | prototype |
| Add ... with this picture | saves, then the next card or the list | prototype |
| Not this event? | the existing picker | prototype |
| Close this flyer | closes it, then the next card or the list | prototype style |
| Open the event | the event editor (`/account/p3/events/<id>`) | current editor |
| The small picture | the whole flyer, bigger | same as the other cards |

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiBGkM7UEG7TM1y6QWs
