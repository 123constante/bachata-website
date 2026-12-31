## Summary
An admin taps a row in the flyer inbox and gets the card: the whole flyer, what it would change with the old value beside the new one, and one Save. "Which event is it?" picks an existing event. Saving goes only through `flyer_inbox_apply_v1`. No price is shown or sent.

Please read before merging:
- **Size:** about 1,690 added lines in the 10 briefed files, over the 1,400 cap; about 510 are tests.
- **A flyer that was never read (`read = null`) cannot be saved.** The live server refuses it (`not_read`), so its card offers "Try reading it again" and Bin, not the picker as drawn.
- **There is no call that reads one card.** The card asks `flyer_inbox_save_v1` with version -1: the live function then writes nothing and answers with the card. A real read function would be cleaner (admin repo).
- **An end time cannot be added to one date that has none.** The live `occurrence.set_time` ignores it without an error, so the card says so and links to the event page.
- **Several events on one flyer:** one is picked and saved, and that closes the flyer. The card says so first.
- **Every week, time:** only when the event has one session and every coming date runs at its time. Otherwise "Open the event".
- After a save the next card opens, as drawn. "Done today" still lists binned flyers only.

One independent review: 5 findings, all fixed, with tests.

## Verified on real data
- Shapes surveyed: read-only on production, 31 December 2026: the live source of `flyer_inbox_apply_v1`, its open and close helpers, `flyer_inbox_save_v1`, `flyer_inbox_match_v1`, `event_command_batch_p5`, `occurrence.set_time` and the version rules of `apply_aggregate_write_p5`. `flyer_inbox_card` has 1 row (ready, weekly, 1 event, 1 picture, no words). 55 live or paused events by format, rule, coming dates, sessions and own pictures: 12 have no coming date, 7 are festivals, 7 have dates with their own picture, 46 have two or more sessions, none lacks a venue, description or picture, none has over 100 coming dates.
- Checks run: 83 new tests in `changePlan.test.ts` and `applyCard.test.ts`; the job table below; the phone walk below.
- NOT verified: a real save, picture upload or email on production (access was read-only; the tests and the walk use a stand-in server); the real card's own screen; the Vercel preview; the 17 red unit tests were not re-run on `main`.

| CI job | Step | Result here |
|---|---|---|
| unit-tests | `test:unit` in two halves | 48,794 pass, 17 fail in 5 files: `integrityCouldNotRun` and four contract files that call the live database. The W2 PR recorded the same 17 on `main`. The run overlapped the review fixes, so the flyer inbox folder was run again after them: 226 pass |
| typecheck | `tsc -p tsconfig.app.json` | 0 errors in the 10 files. `tsc --noEmit -p .` also gives 0 |
| typecheck | `check:rpc-typing`, `check:wallclock-brand` | red, no finding in these files (run before the review fixes) |
| knip-guard | `check-knip.mjs` | pass |
| architecture-guard | integrity, legacy tables, legacy program RPCs, mojibake, dancer isolation | pass |
| architecture-guard | `check:images` (strict) | red, no finding in these files |
| architecture-guard | `lint:architecture` | red, no finding in these files (run before the review fixes) |
| perf-budget | build, `check:chunk-cycles` | pass |
| perf-budget | `check:bundle-budget`, `check:lazy-route-css`, `check:doc-weight`, `check:first-load-requests`, lighthouse | not run |
| e2e-smoke, seo-check | all | not run |

Build rules:
1. Saves: one lock for pick, bin, read and save; versions are the ones on screen; everything is disabled while it saves. "two taps: one save", "nothing can be ticked while it saves", "they left while it was saving", "the event changed since", "the answer was lost after it saved".
2. n/a: nothing is merged, copied or deleted. Every week keeps each date's own changes ("dates with their own picture keep it unless ticked").
3. Loading, error, offline: "%s fails: an error with Try again, which works" (4 calls), "the check fails: Save waits".
4. Data shapes: the tables "what differs" and "what a card is about" (empty, null, past, cancelled, past midnight, far date, 120 dates).
5. Changed code: the inbox row and its kept-on-phone helpers moved to `cardData.ts`; `Inbox.tsx` is the only caller.
6. Typed input: "no signal: the pick and the ticks stay through a reload". The search words are kept with them.
7. n/a: no guard changed.

## Phone QA
- Sizes checked: 390x844 and 320x640, dev build in Chromium with a stand-in server
- Walked: list, picture card, zoom, every Friday, picker, changes card with venue people, save with no signal, reload with ticks kept, save, saved card reopened, unsure event, pick, unread flyer, cancelled flyer, weekly flyer. Nothing spills sideways and every button is at least 44px.
- Not verified: a real phone; real flyer pictures; the preview

| Button | Destination | Prototype/OLD |
|---|---|---|
| Inbox row | the card | prototype |
| Inbox (back) | the list, same place | prototype |
| Bin | next card or the list; Undo in the list | prototype |
| Tap to zoom, Close | the whole flyer, back to the card | prototype |
| Event name | the public event page | prototype |
| Not this event? / Another event | the picker | prototype |
| Event in the picker | the card, checked against it | prototype |
| Choose another event from this flyer | the list of events on the flyer | prototype style |
| Date, Only one date, Every week | stays, checks again | prototype |
| Use for one date, Save for every, Save changes | saves, then the next card or the list | prototype |
| Open the event | `/account/p3/events/:id` | prototype |
| Try reading it again | stays, reads again | prototype |
| Try again, Check again | stays, loads again | site standard |

## Review fix 1
The review found that a one-date time save on a night with a class and a party could change the class's end and still say Saved. Fixed in `changePlan.ts` and `Card.tsx`:

- **A date with two or more sessions never gets an end time.** `occurrence.set_time` sends the start and `new_local_end: null`, so the server moves every session by the same amount. The row shows the new start only and says "All sessions on this date move by the same amount."
- **Only the end differs:** the row cannot be ticked. It shows the old value, "Change the end time on the event page." and "Open the event".
- **Start and end both differ:** the start can be ticked, and below it: "The flyer's end time is not set here. Change the end time on the event page." with the same link. The brief's words were "not changed here"; the night's end does move with the start, so that would not be true.
- **One session:** as before.
- A tick kept from before a row was blocked is dropped.
- `cardData.ts` did not need a change: `DateDetail.sessionCount` already leaves out cancelled sessions and counts added ones, and the card already waits for that read.

### Verified
- New tests: 12 date shapes, the session count, and 3 on the card. 11 of the 16 failed on the old code; the other 5 pin behaviour that stays the same.
- Production, read-only: the live `_cmd_occurrence_set_time_p5` was read again. On 36 coming dates of live events (the next one of each, plus every date with its own session changes), the app's session count equals the server's.
- Shapes, coming dates that are on, no festivals: 1,282 of 1,348 have two or more sessions, and 174 of those have a session past midnight. None has a session without an end.
- Browser, dev build with a stand-in server, 320x640 and 390x844: start and end, and end only. Nothing spills sideways, the link is 44px high, the save sent the start and no end, and the end-only card could not be saved.
- One independent review: nothing blocking. Its two points on the card (the end wording, the old tick) are fixed.

| Check | Result |
|---|---|
| `tsc --noEmit -p .` | 0 errors |
| flyer-inbox tests | 242 pass |
| `test:unit` | 48,814 pass, 18 fail, all in 5 files this PR does not touch. 17 of them fail the same on `main` (822aee8e0, run side by side). The 18th runs only with `CI=1`, which was set here, and fails on how this machine is laid out; it was not run on `main`. Two small wording and tick edits in `Card.tsx` came during this run; the flyer-inbox folder was run again after them |
| knip, dancer isolation, mojibake, integrity | pass |
| eslint on the folder | 0 errors, 3 warnings in `parts.tsx` (not touched) |

### Not verified
- A real save on production, a real phone, the Vercel preview, and the CI jobs not listed above.
- **Still open:** if a session is added to the weekly programme while a card with one session is open, the save can still send an end. That edit does not appear to raise the date's version, so nothing refuses the save (read in the live functions, not run). Closing it needs `applyCard.ts` or the server, both outside this brief.
- An added session with no start time counts as a session here and not on the server. The end is then blocked when it need not be. The count lives in `shared/seriesModel.ts`, outside this brief.

## Walk fix 2
Brief `flyer-inbox-w3a-fix2` (dt_e8619013c02a). Code in `Card.tsx`, `cardData.ts`, `changePlan.ts`, `parts.tsx`. What is sent to the server did not change.

- **"Everything on the flyer matches the calendar"** shows only when the read event has nothing that could not be compared (guest, price, ticket link, class times) and its printed date is on the calendar. Otherwise the card's other sentence. With no picture, such a flyer now says "Not everything compared" (the list's words), not "Nothing differs".
- **No date picked, and the flyer's time is not the time of every coming date:** neither sentence shows, because "the time ... we could read match" would be false. The drawing shows no sentence there either. This goes one step past the brief, which asked for the other sentence.
- **"every Friday"** needs at least two coming dates, all on that weekday, with 7 days as the smallest gap. A cancelled week still counts as a week. An event whose repeat rule is monthly never gets a weekday, because one live monthly event has dates 7 days apart. "every week" in the two hints became "every date" for those events.
- **Times** show as "7pm to 12am", with the existing `timeWord`.
- **As drawn:** "Sundays, 7pm" under the name of a weekly event and in "Which event is it?" rows; the date on each row of a flyer with several events; "Bin" at the right edge; intro and sent words at the drawn size (11.9px at 390 wide, measured in both); "The older flyer"; "Description".

Drawn, but left out:
- "First Thursday, 8pm" and "One date: Sat 23 Jan": the calendar data has no repeat rule and only coming dates. These rows show the next date.
- The "New picture" line and "New event" tag on rows of a flyer with several events, and the city after the venue name.

### Verified
- 23 new tests, 265 in the folder. Before the last fix, the new and changed tests were run on the old code: 35 failed there. 14 of those are older tests that expected the old wording ("19:00 to 23:00", rows without a date); only their expected words changed.
- Production, read-only, 55 live or paused events, coming dates: 22 weekly with gaps of 7 only; 1 weekly on two days (says "every date"); 8 monthly (smallest gap 7 in one, 14 to 28 in the others); 12 with no coming date; 12 with one.
- Browser, production build with a stand-in server, 390x844 and 320x640: matching flyer, guest, missing date, monthly, changes, several events, unsure event. Nothing spills sideways. At 390 the text sizes and the place of "Bin" equal the drawing built from ac7fe4a97. This was before the "no date picked" fix, which only hides a sentence and changes a label; tests cover it.
- One independent review: no change to what is sent, no loosened test. Its first point is the "no date picked" fix; the other three are listed below.

| Check | Result |
|---|---|
| `npx tsc --noEmit -p .` on 7bae94c | 0 errors in branch files |
| flyer-inbox tests on 7bae94c | 265 pass |
| `test:unit` | 48,838 pass, 17 fail, in 5 files this PR does not touch: `integrityCouldNotRun` and four contract files that call the live database. The same 5 files and count were red on `main` (822aee8e0) in the last run above; not re-run on `main` today. Started on 1bae501, so the last fix came in during it; the flyer-inbox folder was run again after |
| knip, dancer isolation, mojibake, integrity (on 1bae501) | pass |
| eslint on the folder | 0 errors, 3 warnings in `parts.tsx` that were there before |

Build rules: 4 (shapes: "names a weekday only when it runs every week", "says everything matches only when it was all compared"), 5 (changed words: old test values updated, `timeWord` reused). 1, 2, 3, 6, 7: n/a, saving, loading, kept ticks and guards did not change.

### Not verified, and still open
- A real phone, the Vercel preview, a real save, and the CI jobs not listed above.
- **After saving a monthly event for every date, the message still says "every week".** It is in `CardPage.tsx`, outside this brief.
- A flyer with another organiser's name can still say "Everything on the flyer matches": the organiser is read but never compared.
- In "Which event is it?" rows, a monthly event with dates 7 days apart can still say "Fridays, 7pm": that list has no repeat rule.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiBoyJuz9nc9P5Wt4Ye
