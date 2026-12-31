## Summary
First screen of the admin-only Flyer inbox at `/account/flyer-inbox`: the waiting flyer cards, urgent first, on the live calls `flyer_inbox_list_v1`, `flyer_inbox_match_v1` and `flyer_inbox_save_v1`. Not linked from anywhere. Opening a card, saving one and adding a flyer are later jobs.

Where this differs from the brief or the drawing:
- **"Undo", not "Put back".** `fpar.copy.matrix.test.ts` forbids "Put back" as a button label in the organiser module. The test is unchanged.
- **Bin sits on the row.** The drawing has it only inside an open card, and cards do not open yet.
- **Green "nothing else differs" is stricter.** The match data has no price, people, class times or ticket link. A flyer that shows any of these says "New picture, not everything compared".
- **Empty state** does not say "add one above", because that button does not exist yet.
- **"Flyer says it is on"** is a new line, for a date the calendar has cancelled.
- **Two files outside the brief's list:** `src/components/catchallClientPaths.ts` (without it the page answers 404; a test pins it) and this body in `docs/handover/`.
- **Size:** over the 900-line cap (about 1,040 lines of code, of which about 270 are tests and 71 are the types).
- **Matching is not a port.** The admin repo could not be read, so `match.ts` is written from the live function, with its own tests. One rule is the admin's: names whose numbers differ ("Edition 4" / "Edition 3", 2027 / 2026, "3rd Friday" / "1st Friday") are never a sure match. Dates and clock times written in a name do not count as such numbers.

## Verified on real data
- Shapes surveyed: read-only on production, counts only. `flyer_inbox_card` has 0 rows, so card shapes come from the live table, its constraints and the read contract. Calendar side: 55 series (54 live, 1 paused), 1,360 dates to come, 12 series with no dates, 12 with one, 25 with over 20 (most is 53), 7 with a cancelled date, 1 date with no stored start, 0 with no end or venue, 0 repeated names, 21 names containing "bachata".
- Checks run: 77 tests in `inboxModel.test.ts` (matching, every card shape to one row, the page and the six situations); the full unit suite; the job table below; one review round, 8 findings, all fixed.
- NOT verified: a real card, picture or bin on production (there are no cards, and access was read-only); matching against the admin repo's `flyerMatch.ts` and `flyerChanges.ts`, which could not be read; `flyer-inbox-read`, which is not built yet, so Try again was only seen failing.

| CI job | Step | Result here |
|---|---|---|
| unit-tests | `test:unit` | 4 shards: 19 tests fail, and the same 19 fail on clean `main` here (12 call the live site, which this sandbox blocks; 5 in `integrityCouldNotRun`; 2 in `ticketList.routes`). `p3Roles` failed once under load and passes alone. Shards ran before the review fixes; the inbox, `app/`, route-list and copy tests were run again after them, all passing |
| typecheck | `tsc --noEmit -p .` | pass |
| typecheck | `check:rpc-typing`, `check:wallclock-brand` | red on `main` too, no finding in these files |
| knip-guard | `check-knip.mjs` | pass |
| architecture-guard | integrity, legacy tables, legacy program RPCs, mojibake, dancer isolation | pass |
| architecture-guard | `check:images` (strict) | no finding in these files |
| architecture-guard | `lint:architecture` | 51 findings, the same 51 as `main` |
| perf-budget | build, `check:chunk-cycles` | pass |
| perf-budget | `check:lazy-route-css`, `check:bundle-budget` | red on `main` too, same output |
| perf-budget | `check:doc-weight`, `check:first-load-requests`, lighthouse | could not measure here |
| e2e-smoke, seo-check | all | not run here |

## Phone QA
- Sizes checked: 390x844 and 320x640, production build, made-up data on a fake server
- Walked: signed out goes to sign-in and back; not an admin sees "No access" and makes no inbox call; list of 22 cards; Try again failing; bin, reload, Undo; reload returns to the same place; empty; offline error and retry. Nothing spills sideways or past the card, and every button is at least 44px tall.
- Not verified: a real phone, the preview deployment, and the page with real flyer pictures

| Button | Destination | Prototype/OLD |
|---|---|---|
| Bin | stays on the list, card moves to Done today | prototype (moved from the card to the row) |
| Undo | stays on the list, card is waiting again | prototype style |
| Try again (stuck card) | stays on the row, calls `flyer-inbox-read` | prototype style |
| Try again (error) | loads the list again | site standard |
| Show more | next 50 cards | site standard |

Preview: PREVIEW_URL

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiAQ57QQWnyjxtRjArf
