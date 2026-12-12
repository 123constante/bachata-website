# ev-shell W5c: status sheets, My events states and the test fixture

Size: 5 files, 400 lines
Design: owner-approved frozen mockup `night-timeline.html`; the visible text of every case is in `docs/briefs/ev-shell-w4-frames.md` on `brief/ev-shell-w4` (`git fetch origin brief/ev-shell-w4 && git show FETCH_HEAD:docs/briefs/ev-shell-w4-frames.md`). Flags `organiserMatchEventPage` / `organiserMatchMyEvents`; flag off must keep today's DOM and words.

Never run `gh api`. All paths are under `src/modules/organiser/p3`. Another worker (W5a) is changing `v2/EditorV2.tsx`, `v2/NightBody.*` and `new/SheetSession.tsx` at the same time: do NOT touch those files.

## First: INVENTORY.md
Write `INVENTORY.md` (scratch file, do not commit): one row per item below with the component that draws it and the cause. End with a coverage count and paste it in the PR body.

## Fix (files: `r4/__fixtures__/eventFixture.tsx`, `v2/StatusSheets.tsx` and/or `v2/EventStatusSheets.tsx`, `v2/eventStatus.css`, `r4/R4EventsMatch.tsx`)
1. End sheet (frame `ev-end`, mockup 390x844): "Dancers will see it as finished." and "Last night" draw as small unstyled text and the title sits lower. Match: title 19px 700, "Close" 19px 600 #b9481a, sentence 15px 400, "Last night" 15px 700, date choices 48px high with 2px #b9481a border and 15px 600, "Yes, end it" 52px #1d0a03 white 700, all 'Inter Variable' (the `.evs-sheet` rules in `eventStatus.css` already have most of these).
2. `ev-end-tonight`: the last-night choices must be the frame's dates (they show 18 and 25 Dec instead of 11 and 18 Dec). Find whether the fixture clock or the sheet's date rule is wrong.
3. `ev-remove-ask`: copy must be the frame's words.
4. `ev-ended`: My events is missing the Fridays / Sundays tabs when the finished block shows.
5. `ev-paused` (check `ev-restarted`, `ev-liveagain` too): the "Past parties" row at the bottom is missing.
6. Fixture: "Online ticket £NaN" shows on the card form (seeded ticket type shape does not match what the reader expects: fix the seed; if real app code is wrong, say so in the PR body and fix only if it is inside your files).
7. Fixture: seed the night's programme for Bachata Fridays exactly as frame `ev-night` (Beginners class 8 to 9pm Ana, Marco invited; Improvers 9 to 10pm Sofia not claimed, James expired; Social 10pm to 2am DJ Leo; through the same read the current night editor uses), 5 going (A, B, C +2), 4 guests, 12 in the raffle, and the one-off `ev-one-night` line-up.
8. Fixture: install the stubbed `supabase.rpc` before any child renders or runs effects (today it is in a `useEffect`, which runs after the children's).

## Done when
`npx tsc --noEmit -p tsconfig.app.json` has 0 errors in your files and the organiser tests pass. Over the file cap or cannot draw something without more files: stop at the cap, list it in the PR body. Commit, push, and put `[worker-done <ticket>]` in the last commit subject.
