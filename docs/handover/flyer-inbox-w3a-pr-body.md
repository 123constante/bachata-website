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

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiBoyJuz9nc9P5Wt4Ye
