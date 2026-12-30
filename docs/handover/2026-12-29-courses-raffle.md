# Courses web job 4: the raffle on a course is class 1 only (PARTIAL)

Branch `claude/courses-make-raffle`. Brief: `docs/briefs/courses-make-web-4.md` on `brief/courses-make-web`.
The bot opens the PR; its body is still the stub. Text to paste is at the end.

## Done
- Winner: pick row, share step, poster, WhatsApp text and home card say class words on a course only.
- Organiser: `raffleNightsFor` narrows the list inside `useRaffleNights`, so the box, the sheet, the Raffle screen
  and the night page all show class 1 only. The stored answer keeps every class for attendance (tested).
- One winner, the class 1 line, the free-course rule, the refusals, "Only the page owner can do this.".

## Open
1. `npm run check:dancer-area-isolation` is RED, rule (a). One PR changes `src/modules/dancer-app/` and 9 files that are
   not on the seam list. The script says a new seam is an orchestrator decision, so the list was not touched. Either
   add the 9 files to `scripts/dancer-area-isolation-allowlist.json` (earlier PRs did that), or split the home card out.
2. Browser: the winner's home card and share step on a course (only unit tests so far), and the before/after pictures
   of a weekly event. The home walk needs the dancer mocks of `tests/e2e/dancer-app/profile-dash-home.spec.ts`; the
   weekly raffle screen needs a mocked date equal to the fake's next Friday (2026-10-09).
3. The raffle walks (`raffle-v3-walk`, `walk-r4-shell`, `organiser-editor-v2`) and `npm run lint` were not run.
4. The PR body, with the per-job CI table and the tap table.

## Choices to check
- 14 files, about 570 added lines (about 300 are tests): over the brief's 500.
- `useRowOnAnyPage` needs the organiser shell, which the existing tests of the box and sheet do not mount. The course
  fact is read from the same home answer, over every page, without it.
- "Free" = the free way to pay, or a price list where all is 0, and no paid ticket. No price at all is NOT free, as on
  the server. The brief can also be read the other way.
- A course with a second run: the server lets a winner pick class 1 of each run, but the organiser read has no run
  number, so the organiser sees the earliest class only. Production has 1 such course, archived.
- With two or more wins on the home card, the "do not need to book" line sits under the card (WinTicket.tsx is not in
  the file list). "Lock this night" and "Pick your night" on the pick screen are unchanged.

## PR body
## Verified on real data
- Shapes surveyed: read-only counts of every format and status; 21 courses (2 live, 16 ended, 3 archived), 3 to 30 dates each, 2 cancelled classes, 1 with a second run; 6 with the raffle on, none live; no course marked free. The live raffle functions were read.
- Checks run: full unit suite in 3 shards (17 failures, the same 17 as main); app typecheck 0 errors; build; knip; mojibake; integrity. `check:images`, `lint:architecture`, `check:bundle-budget`, `check:first-load-requests`, `check:lazy-route-css` and `check:p3-refusal-reasons` fail here and on main alike.
- NOT verified: any signed-in screen on production; `check:dancer-area-isolation` is red (seam list).
## Phone QA
- Sizes checked: 390x844
- Walked: pick screen (course and weekly), organiser Raffle screen and raffle box on a course, with and without a winner, on mocked data; also 320 wide, nothing spills sideways.
- Not verified: winner's home card and share step in a browser; weekly before/after pictures; a real phone.
