# Handover: add next month, website slice C (public course page)

Ticket dt_cf91b236fb1e. Branch `claude/add-next-month-public`. Brief: `brief/add-next-month-public:docs/briefs/BRIEF-add-next-month-public.md` (v2).

## Done
- `EventPageSnapshotOccurrence.blockNo?: number | null`; `parseOccurrence` (useEventPageQuery.ts, also used by the SSR loader) reads `block_no`. Missing or non-integer = null = block 1.
- `courseLadderModel`: `weekNumber` restarts at 1 in each block; rows carry `blockNo`, `blockSize`; `blocks[]`, `multiBlock`. `weekCount` = the CURRENT block (block of the next class, else the last block). A cancelled night is still unnumbered and uncounted. `declaredTotalSessions` works as before (compared with the current block's count).
- `WeeksLadderBlock`: when a course has more than one block, rows read "Class n of N", every upcoming row of every block is listed in date order, and past rows fold into one native `<button aria-expanded aria-controls>` "Past classes (k)". A deep link to a past date opens the fold. **One-block courses (every block_no null, which is ALL of prod today) render exactly as before** ("Week n", no fold), per the brief's "page unchanged" rule. The prototype's "Old link, no new block" fold for a one-block finished course is therefore NOT built: the brief's unchanged rule wins.
- Tests: `bento/blocks/__tests__/courseLadderBlocks.test.tsx` (21 tests: the model matrix and failure list, plus fold open/closed/keyboard, jsdom).

## Inventory (readers of the course dates)
| Reader | Numbers / counts dates? | blockNo effect |
|---|---|---|
| courseLadderModel.ts | yes (numbering, headline) | covered: per block |
| WeeksLadderBlock.tsx | yes ("Week n" / "Class n of N", headline) | covered |
| BentoPage.tsx ~482 (`hidden.add('dates')` when <=1 occurrence or not a course) | counts length only | no change needed |
| BentoPage.tsx ~601 (renders the ladder) | no | passes occurrences through |
| nextPublicNight.ts (next-night note) | picks a date, no numbering | no change needed |
| DateBlock / hero tile (one occurrence) | no numbering | no change needed |
| NightPicker / EventTicketsPage `nights` | lists nights, no numbering | no change needed |
| buildEventJsonLd (BentoPage ~703) | ONE Event node with the on-screen occurrence's start/end; no date list | no change needed |
| Calendar (useCalendarEvents / calendarUtils) | reads its own RPC, not the snapshot | out of scope (density-exempt files untouched) |
| useEventPageQuery.ts parseOccurrence | mapper | covered: reads block_no |
| Tests asserting "Week n" / "n-week course": courseLadderModel.test.ts, WeeksLadderBlock.test.tsx | | still pass unchanged (one-block shapes) |

coverage: covered 11 of 11, GAP 0

## Findings asked for by the brief
- **Booked / going state is per occurrence.** "Who's going" reads `get_nights_going_v1` / `set_my_going_v1` per night (BentoPage ~147, ~973); the going intent is keyed by `occurrenceId` and `goingIntent.ts:152` returns `'none'` unless `intent.occurrenceId === occurrenceId`. A block-1 date's state cannot show on a block-2 date. No carry-over was added.
- **Does the month-1 whole-course ticket stay on sale after its first date passes?** By code, YES unless the organiser set `sales_close_at`: `ticket_types_public_v5` lists types with status on_sale/sold_out on a live series, and `_ticket_effective_close_v1` returns `sales_close_at` ONLY for `kind = 'course'` (no night-end close, unlike per-night tickets). The per-night refusal `_ticket_night_refusal_v1` applies only when an occurrence is passed (not read). Prod shapes (read only, 2026-12-22): **zero** `kind='course'` ticket types exist, and no live course series has any ticket type, so no dancer can hit it today. Nothing about money was changed. This needs an owner decision before course tickets go live with add-next-month.
- **SEO:** canonical URL unchanged. The JSON-LD lists no dates today: it is one Event node for the occurrence on screen (startDate/endDate). Not changed.

## Prod shapes surveyed (read only, counts only)
- 10 live course series, all one block, every `block_no` null (column already exists on `event_occurrence_p5`); 2 with dates still coming (max 16 dates), 8 all past (max 8); none with a cancelled date.

## Verified
- tsc run on the branch head: 0 errors (whole project).
- vitest: src/modules/event-page/bento/blocks (24 files, 238 tests) and every test touching parseEventPageSnapshot / useEventPageQuery / buildEventJsonLd (9 files, 196 tests) pass. Earlier: all of src/modules/event-page (59 files, 574 tests) pass.
- check:mojibake clean.
- `npm run lint` chain: 7 links red (check:no-social-word, lint:architecture, check:rpc-typing, check:years-dancing-formatter(+self-test), check:wallclock-brand, check:journey-grid). The six I re-ran on a clean origin/main worktree are ALSO red there, and none of the failure lines name a file on this branch: pre-existing.

## Not verified
- No PR opened: this worker was told never to run `gh api`, and the plain-git route cannot open one. **Needs the orchestrator/owner to open the PR** from this branch with the body below.
- No browser walk at 390x844 (the brief says the worker cannot walk); no prod data has a second block yet, so the new layout cannot be seen on a live page until the admin slice ships block_no in event_view_p5.
- Full `npm run test:unit` did not finish inside 10 minutes here; only the subsets above were run.
- /code-review skill not run; one self-review pass (found and fixed a fixed DOM id -> useId).
- The new tests were not run against the unfixed code (they use fields the old model does not have, so they could not pass there).
- Vercel preview URL: not read (no gh api); check the PR checks.

## PR body (paste)
```
## Summary
Website slice C of add next month: the public course page numbers classes per block ("Class n of N"), counts the current block in the headline, and folds past classes behind "Past classes (k)". Reads `block_no` as an optional field; with it missing/null (all of prod today) the page is unchanged.

## Inventory
See docs/handover/add-next-month-public.md (coverage: covered 11 of 11, GAP 0).

## Verified on real data
- Shapes surveyed: 10 live course series on prod (read only, counts): all one block, block_no null on every date; 2 running (up to 16 dates), 8 all past; 0 course ticket types.
- Checks run: tsc 0 errors; vitest event-page bento blocks 238 tests + snapshot/JSON-LD 196 tests; check:mojibake; lint chain (7 links red, same on origin/main).
- NOT verified: no browser walk; full test:unit not finished; no prod course has a second block yet.
## Phone QA
- Sizes checked: 390x844 not walked (worker cannot walk); layout reuses the existing ladder rows, fold button min-height 44px.
- Walked: none; jsdom tests cover fold open, closed and keyboard focus.
- Not verified: real-phone render of the fold and "Class n of N" rows.
```
