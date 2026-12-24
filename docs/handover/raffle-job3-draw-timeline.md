# Raffle job 3: Timeline drawing on the real screens (report)

Brief: `docs/briefs/raffle-job3-draw-timeline.md` on `brief/draw/raffle-job3-timeline` (blob 46dd57b). Ticket dt_2c0a61ad4b2c.
Branch: `draw/raffle-job3-timeline`. This is a DRAWING for the owner to approve, not a release. No PR was opened: the brief says not to.
No database change, no migration, no edge function change, no new flag.

## Winner photos and the far-date line (brief `raffle-job3-draw-photos.md` v2, ticket dt_6b0189a9c6af)

1. Winner photos are back on the event page box, the past-date box and the festival box: `PersonAvatar` plus first name, profile link kept where there was one. The festival reel shows the photo in place of the big initial. Made-up photos are drawn faces held in `data.ts` (no real person, no image host).
2. A date more than 60 days away (London date) adds "Winners can pick this event once it is less than 60 days away." to the box (`far-date-line`). Cases `4-far-date`, `10-far-date`.

Cases: 94 of 94 walked at 390x844 and 320x640, sideways spill 0, page errors 0 (`CASES 94 BAD 0`). Pictures re-committed for the cases that show a box; the others show unchanged screens.

Winners without a photo: the screens do not filter them. The board (`raffle_public_board_v1`, read on prod) already drops them, which is today's rule. Two reads can still carry none, and would show the initial as main does: the "Recent winners" strip (`raffle_winners_wall_v1`) and `pastWinners` (not sent by the app yet). Say if those two should hide such a winner too.

New server data: `avatarUrl` on each `pastWinners` entry. The far-date line needs none, but the live board lists only 60 days ahead, so it cannot show live until the server lists further dates.

Files changed outside the brief's list: `src/lib/raffleBoard.ts` (the 60-day rule and line, shared by both boxes), `src/components/raffles/raffleTimeline.css` (chip and reel rules now match direct children only, so the avatar is not styled as a chip), `RaffleBlock.board.test.tsx` (it asserted "no photo" on a chip; it now asserts the photo, and its winners have photos), this report. `RaffleRedesignA.tsx` is in the list but not changed: neither change is about the raffles page. `main.tsx` unchanged.

Code review (low, one round): nothing in this change. Two points on code already on the branch, not changed here: a failed background re-read of the board hides the box and an open entry screen (`RaffleBlock`, `FestivalRaffleSection`); under `ORGANISER_LOOK_NIGHT` a held winner also greys the "who can win" buttons (`RaffleParts.tsx`).

Checks: raffle tests (`vitest run RaffleBlock FestivalRaffle raffleBoard`) 85 of 85; `npm run typecheck` 0 errors. Verified: pictures of the main box cases looked at, both sizes. Not verified: a photo that fails to load was not walked (the fallback is `PersonAvatar`'s own); full unit suite, e2e, pre-ship, Vercel preview, real data.

## Redraw: three changes (brief `raffle-job3-draw-pro.md`, sha 9c0e36d2, ticket dt_daadd9c0ccdb)

1. No closed state in the v2 screens. Gone: cases `4-closed`, `8-closed`, `10-closed`, the festival box `closed` prop and the entry screen's "This raffle has closed.". `raffle_join_pool_v1` (read on prod) never answers that entry is closed.
2. Past date of a running event: event box and festival box show that date's winners, no way to enter, no next raffle. No winner = no box. Cases `4-past-date-winner`, `4-past-date-nowinner`, `10-past-date-winner`.
3. Far date: cases `4-far-date`, `10-far-date` (90 days away; the date is on the page, in full, with the year when it is next year). The box itself carries no date, as in the approved look. The screens had no date limit, so no screen change.

Still says "Entries closed": the OLD bento tile in `RaffleBlock.tsx` (only with the raffle v2 flag off), and the old per-event reply "Entries have closed for this raffle" it can show. That tile does close entry at its cutoff, so the brief's "nothing in the app closes entry" does not hold for it. Left unchanged.

Cases: 94 of 94 walked at 390x844 and 320x640, sideways spill 0, page errors 0 (`CASES 94 BAD 0`). Only the new pictures, the index and `walk-results.txt` were re-committed; other pictures are unchanged screens.

Needs new server data (not sent by the app yet):
- `pastWinners` on `RaffleBlock` and `FestivalRaffleSection`. `raffle_public_board_v1` drops winners older than 7 days, and the event page does not pass the date's winners to the box. Pass an empty list for "no winner".
- Far dates: the board lists dates only up to 60 days ahead (`_raffle_public_board_live_v1`), so the live box stays hidden beyond that until the server changes.
- Not drawn: the box picks the event's earliest coming date on the board, not the date being viewed.

Files changed outside the brief's list: none of screen code. Tests: `RaffleEntryDialogV3.test.tsx` (the closed-note test now asserts the ordinary "did not send" words, never "closed", because the state was removed), `FestivalRaffleBox.test.tsx` (the closed row became a past-date row, same reason), `RaffleBlock.board.test.tsx` (two past-date tests added). This report.

Checks: see the end of this file. The sections below describe the first drawing; counts and closed cases there are superseded.

## How to look at it

- Pictures: `prototype/raffle-job3/shots/`. `390-<case>.jpg` is the whole page with the real site header and footer; `320-<case>.jpg` is what a small phone shows first. `390-index.jpg` is the index page.
- Live: `node prototype/raffle-job3/build.mjs <outDir>` then open `<outDir>/page.html` (index page, every case linked in journey order) or `page.html?case=<name>`.
- Walk: `node prototype/raffle-job3/walk.mjs <outDir>` (optional second argument filters case names). Results: `shots/walk-results.txt`.

## Cases

82 cases in the drawing, all walked at 390x844 and 320x640: sideways spill 0, page errors 0 (`CASES 82 BAD 0`). Walked on e76dcd2; 6db0bb8 changes no picture.

Against the 82 lines of `docs/design/raffle-job3-checks.json` (each line's "shows" words present and "gone" words absent, checked by script at 390): 80 of 82 match. The two that differ, both on purpose:

- `N 7 elsewhere` ("Win a free night elsewhere"): drawn as NOTHING. Owner decision: an event with no raffle shows nothing raffle-related. Case `7-elsewhere` shows the page with no box.
- `N 1 row tap`: in the look file a tap shows a note. On the real screen each row is a real link to that date in the organiser's events, so there is no note to check. Visible in `1-many`.

Case names by screen (`?case=`):

- 1 Raffle list: `1-many 1-more 1-nextopen 1-nextoff 1-nextlocked 1-viewonly 1-one 1-cancelled 1-none 1-error`
- Open/close sheet (RaffleSheet): `sheet-close sheet-open`
- 2 Turning it off: `2-ask 2-hand 2-nothing 2-saving 2-off 2-offhand`
- 3 Cannot turn off: `3-winner 3-admin 3-owner 3-failed 3-whoset 3-whofail`
- 4 Event page and entry: `4-box 4-nobox 4-fest 4-form 4-wafail 4-sending 4-done 4-closed 4-bad 4-badform 4-raffles`
- 7 Event page box: `7-in 7-empty 7-elsewhere 7-won`
- 8 Entry screen: `8-already 8-won 8-closed 8-wifi 8-number 8-badphone 8-nophone 8-offline 8-failed 8-entering 8-slow`
- 10 Festival box: `10-enter 10-in 10-closed 10-winner`
- 9 Raffles page: `9-open 9-next 9-in 9-nowinners`
- 5 I can't come: `5-ask 5-unsure 5-failed 5-saved 5-none 5-scanned 5-used 5-cancelled`
- 6 Past events: `6-list 6-nolist 6-ask 6-many 6-noshow 6-running 6-scanned 6-failed 6-noname 6-viewonly 6-nowinner 6-cancelled 6-error`
- 11 Admin stand-in (prototype only, admin lives in another repo): `11-on 11-ask 11-off`

## Six situations

- Signed out: organiser screens keep the existing sign-in gate (`WorkspaceGate` is untouched and still wraps the Raffle screen); the public raffle box and entry need no sign-in. Not drawn as its own case.
- No signal: a failed save keeps what was typed and shows the message. Drawn: `3-failed`, `3-whofail`, `6-failed`, `8-offline`, `8-failed`, `5-unsure`, `1-error`.
- Reload or Back: the drawing reads made-up data only (a made-up server in the page's memory). Back from a past date returns to the list (the arrow on a past date; Close leaves both).
- Second save: nothing is saved by the drawing. The "Turn off?" question is asked again only while the switch is still on.
- Account type: only owner or admin change the switch. Team sees it greyed with the reason (`1-viewonly`, `3-owner`). Others get the existing refusal line (unchanged).
- Off or not loaded: raffle off, unread, loading or failed means no raffle box (`4-nobox`).

## Props that need new server data (the drawing passes them; the app does not send them yet)

- Dates set by hand: `stayOn` on `SeriesSwitchCard` and `R4RafflePage`, `handSet` on `R4RaffleNights`. Used by "Set by hand, so they stay on: ..." and "(set by hand)".
- Party still running after midnight: `running` on `PastDate`, `runningOcc` on `R4RafflePage` ("You can answer when the party has finished.").
- WhatsApp could not reach the number, told on the next visit: `unreachable` on `RaffleBlock`, `RaffleEntryDialog` and `RaffleRedesignA`.
- Needs confirming, no new prop: "A winner has a place on a coming event" is read from the night's `locked` flag before the tap. The server refusal `holds_locked_win` still shows the same words if the guess is wrong.
- Drawing only, no server data: `preview` on `RaffleEntryDialog` opens the screen in a state the app already reaches through real replies. `failed: 'unsure'` on `CantCome` needs no new data (the page sets it when the call gives no answer).

## Files changed outside the brief's list

- `src/modules/organiser/p3/r4/raffleTimeline.css` and `src/components/raffles/raffleTimeline.css` (new): the look's styles, ported from the look file, scoped under `.rtl-o` / `.rtl-sheet` (white) and `.rtl-d` (cream).
- `src/components/raffles/raffleTimelineFonts.ts` (new): loads the cream look's font once. Needed because event-page files may not import from `dancer-app`.
- `knip.json`: the drawing folder is an entry, so exports only the drawing uses are not flagged.
- Inside `prototype/raffle-job3/`, three files beyond the six the brief names: `organiser.tsx`, `dancerBox.tsx`, `dancerRaffles.tsx` (the cases, split by area).
- Tests, words or markup changed on purpose, nothing deleted, skipped or loosened:
  - `raffle.matrix.test.tsx`, `raffleSelling.test.tsx`: "night" is now "event" in the open story, the close question and the held-winner line.
  - `pastSheets.test.tsx`: the past list reads newest first, and a row reads weekday and day under its month heading.
  - `consistency.matrix.test.tsx` (G1, no short weekday or month names in the organiser module): `p3/r4/R4RaffleV2.tsx` joins the list of files that print short dates on purpose, because the look prints "Fri 15 Jan". This is an exception to an owner rule: say no and the screens go back to "Friday 15 January".
  - `raffleAfterWin.test.tsx`: "event" words; a call with no answer says "We could not check if that saved. Try again."
  - `RaffleWinnersOneList.test.tsx`: "Won a free night".
  - `RaffleBlock.board.test.tsx`, `RaffleBlock.tileSheet.test.tsx`: the box hides when the event has no raffle, while loading and on error; the lever is now the "Enter the raffle" button; "Won this event"; chips are names only.
  - `RaffleEntryDialog.joinedMark.test.tsx`, `RaffleEntryDialog.redesign.test.tsx`, `RaffleEntryDialogV3.test.tsx`: the enter button's test id, refusals shown under the number instead of a toast, "event" words, curly apostrophes.

## What is not in the look yet

- The organiser Timeline look shows only with the existing flag `ORGANISER_LOOK_NIGHT` on. With it off the old Raffle screen is unchanged and does not ask "Turn off?".
- `RaffleSheet`: the open/close question and its failed state are in the look. The rest of the sheet (the body NightHub opens, the "who can win" chips, the message-us step) keeps today's look, and some of its lines still say "night".
- Dancer side: winner rows on the raffles page keep a small square for the photo so the profile link still works; the pick-again card greets in both states; big headings shrink on narrow phones to avoid spill; the sticky bar on the raffles page floats mid-page in whole-page pictures.
- `FestivalDetail.tsx` still carries the old `.raffle-band` styles, now unused. `raffleNightCards.css` rules are now unused. Old-sheet branches for `redesign` in `RaffleEntryDialog` can no longer be reached. Left alone: not in the list.

## Checks

- `npm run test:unit` on e76dcd2: 42839 passed, 20 failed. 3 were this branch's and are fixed in 6db0bb8 (`r4DoorV2.matrix` x2: the list now copes with a read that has no list; `consistency.matrix` G1: see tests below); those two files then pass, 74 of 74. The other 17 fail the same way on a clean copy of `main` in this sandbox (live-database contract tests with the network blocked, and `integrityCouldNotRun`): `eventViewCompat.contract`, `latestEvents.contract`, `occurrenceProgram.contract`, `publicEventPageLineup.contract`, `integrityCouldNotRun`. The full suite was not re-run after 6db0bb8.
- tsc run on 6db0bb8: 0 errors in branch files.
- That typecheck is `npm run typecheck` (`tsc -p tsconfig.app.json --noEmit`). `npx tsc --noEmit -p .` checks no files in this repo (the root tsconfig has none), so it was not used. The prototype folder was type-checked separately: 0 errors.
- `node scripts/check-knip.mjs`: pass (557 findings, baseline 557).
- `npm run check:mojibake`: pass.
- `npm run check:dancer-area-isolation`: RED on this branch, not on main. Rule (a) flags every changed file outside `src/modules/dancer-app/` once any dancer-app file changes, and the brief's file list has both. No (b) or (c) finding. To ship, the dancer-app files (`RaffleCantCome.tsx`, `raffleNightCards.tsx`, their test) need their own PR.
- `scripts/prepush-check.mjs` does not exist here. By hand: no PR body, no migration, no undo SQL, no new guard entry-point script.

## Verified / Not verified

Verified: every case walked in a real browser at 390x844 and 320x640 with made-up data; words checked against the checks file; pictures looked at for the raffle list, the Turn off? sheet, the locked banner, a past event, the event page box and the entry screen.

Not verified:

- Real data shapes: no survey was run. The brief says made-up data only.
- `tests/e2e-phone/invite-w2-golive.phone.spec.ts` clicks "Pull the lever to enter the raffle". With the raffle v2 flag on, that button is now "Enter the raffle", so this spec will likely fail. Not run, not changed.
- No e2e suite was run (`test:e2e`, `test:e2e:p3`, phone QA). `/code-review` was not run. `npm run pre-ship` was not run.
- Vercel preview URL: not fetched. This session's network policy blocks `api.vercel.com` (a token is present). The preview does not show the drawing anyway: the drawing is its own build, and the pictures are in `shots/`.
- The legacy (flag-off) organiser screen and the old entry sheet were covered by unit tests only, not walked.

## Next steps

1. Owner looks at `shots/` (or the built page) and approves or sends changes.
2. If approved: split for shipping (dancer-app files apart), add the server data for the three props above, fix the phone spec, decide whether the flag-off organiser screen also asks "Turn off?".

## Checks on the redraw (code at 5003622)

- `npm run test:unit`: 42856 passed, 17 failed, 26 skipped. The 17 are in `eventViewCompat`, `latestEvents`, `occurrenceProgram`, `publicEventPageLineup` (contract) and `integrityCouldNotRun`: the same five files the first drawing recorded as failing on a clean `main` in this sandbox (network blocked). Not re-run on `main` this time.
- tsc run on 5003622 (`npm run typecheck`): 0 errors in branch files.
- `check-knip.mjs` pass (557, baseline 557). `check:mojibake` pass.
- `check:dancer-area-isolation`: still red for the reason under Checks above (dancer-app and other files on one branch); this redraw touched no dancer-app file.
- Not run: e2e suites, `/code-review`, pre-ship, Vercel preview. No PR (the brief says not to).
