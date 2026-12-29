Brief-version: 2
Branch: claude/courses-make-page
Design: https://claude.ai/artifact/NDNFFzTTcYhfRDVBCBS44D (owner said "build this" on 2026-12-29; frozen at commit bafd42c89)

# Courses, web job 3 of 4: the page dancers see for a course

Size: 15 files, 450 lines

Runs at the same time as jobs 1, 2 and 4. No shared files. Its own PR. It must be merged before job 2 starts, because job 2 shows this page to the organiser.

## Goal

A course page talks about a course and its classes, says how to pay and how to book, and says clearly when it is cancelled or finished. Every other event page stays exactly as it is.

## Start

A new branch `claude/courses-make-page` from `origin/main`.

## What main lacks

- "Course, N classes" at the top and the button to ask the organiser -- grep: ask-to-book
- The raffle line for a course on the entry sheet -- grep: raffle-course-line
- A way to show the page to its organiser without counting a view -- grep: preview?: boolean
- Words for a refused course ticket -- grep: course_tickets_paused

## Files

- `src/modules/event-page/bento/BentoPage.tsx`
- `src/modules/event-page/bento/EventCancelledBanner.tsx`
- `src/modules/event-page/bento/EventStickyActionBar.tsx`
- `src/modules/event-page/bento/blocks/*` : WeeksLadderBlock.tsx, DateBlock.tsx, CoverBlock.tsx, RsvpBlock.tsx, RaffleBlock.tsx, courseBooking.ts
- `src/modules/event-page/bento/modals/RaffleEntryDialog.tsx`
- `src/modules/going/goingCopy.ts`
- `src/lib/raffleBoard.ts`
- `src/modules/event-page/bento/__tests__/courseBooking.test.tsx`
- `src/modules/organiser/tickets/ticketModel.ts`
- `src/modules/organiser/tickets/__tests__/ticketModel.matrix.test.ts`

## What to build

1. The exact changes are the list `PAGE_CHANGES` in `prototype/courses-make/vite.config.mjs` at commit `bafd42c89` (`git show bafd42c89:prototype/courses-make/vite.config.mjs`): 12 files, each with the old line and the new line. Make all of them.
2. The mockup swaps some words for EVERY event because it only shows courses. In the app each is for courses only (`format` course). That means: goingCopy.ts gets a new line for a course and keeps the old one; raffleBoard.ts gets a second far-date line; RaffleBlock.tsx and RaffleEntryDialog.tsx are told whether it is a course. Every other event keeps "night" and "every event", word for word.
3. Course page: "Course", a dot, then "N classes" at the top; "Next class"; the three lines nobody typed are gone; "How to pay: ..." or "Free"; "Book each class", with "Pay as you go" only when people can just turn up; "This course is cancelled"; "Finished"; "This course has been cancelled"; "On this course? Tap I'm going." or "Booked already? Tap I'm going.".
4. "Ask the organiser to book" shows when a course must be booked first, has no booking link, and its one organiser shows a contact. It moves to the organiser card and puts the focus on its first link. No contact: today's words stay.
5. Raffle box on a course: "Win a free class", "Won a free class here", and the line "If you win and pick this course, you get class 1 free. Pick it before it starts, {date}." The date is class 1's. The server already sends it: on a page opened at class 2 or later, `raffle_event_box_v1` returns class 1 in `night`. So show `night`'s own date and never the date of the page. Once class 1 has started it returns `past: true` and `night: null`: no entry box, only past winners if there are any.
6. In ticketModel.ts add to the REASON map: `course_tickets_paused: 'Card tickets for courses are not ready yet. Dancers can still pay you directly.'` The server gives this reason (`{ok:false, reason:'course_tickets_paused'}` from `ticket_type_upsert_v1`) for a new course ticket.

7. BentoPage takes an optional `preview?: boolean`, default off. When on, it gives `useRecordEventView` a null id, so no view is recorded. Nothing else changes. Job 2 uses it.

## Cases to match

page-filled, page-no-price, page-loading, page-error, page-not-found, page-free, page-started, page-started-one, page-one-off, page-cancelled, page-finished, page-turn-up, page-free-turn-up, page-no-link, page-no-contact, page-raffle, page-raffle-far, page-raffle-today, page-raffle-started, page-raffle-closed, page-raffle-free.

## Tests

- In courseBooking.test.tsx: each point above on a course, and the same page as a weekly event with its old words. Update the two "Pay as you go" checks to the new rule.
- Raffle: a course opened at class 3 shows class 1's date; after class 1 starts there is no entry box; a weekly event is unchanged.
- With `preview` on, no view is recorded after 3 seconds, even with view tracking on; without it, as today.
- ticketModel: `course_tickets_paused` gives its own words.
- The existing raffle and page tests stay green without edits. If one needs an edit, the change is not course-only: fix the change.

## Six situations

- Signed out: a signed-out dancer sees the same page and words; the going button and the raffle entry ask as today.
- No signal: the page's own loading and error states stay (page-loading, page-error).
- Reload or Back: the page is the same after a reload, and Back from the entry sheet keeps a typed number, as today.
- Second save: going and raffle entry are not changed; a second tap does what it does today.
- Account type: dancers, organisers and signed-out visitors see the same course words; only the ticket refusal is for organisers.
- Off or not loaded: an unknown format or a page with no course facts shows today's words; no raffle answer means no box.

## The mockup and how to see it

The mockup is a prototype folder, `prototype/courses-make/`, on branch `claude/courses-make-draw`. It is FROZEN at commit `bafd42c89`. Nobody edits it.
It draws the app's own parts with made-up data. Make your own pictures from that exact commit, in a folder of its own:

```
git fetch origin claude/courses-make-draw
git worktree add ../courses-mockup bafd42c89
cd ../courses-mockup && npm ci && npx playwright install chromium
node prototype/courses-make/build.mjs ../courses-mockup-out
node prototype/courses-make/walk.mjs ../courses-mockup-out
```

The walk writes one picture per case at 390x844 and 320x640 in `../courses-mockup-out/shots/`. The last line is "WALK DONE cases=.. failed=..".
Open one case by hand: `../courses-mockup-out/page.html#<case id>`. All case ids: `prototype/courses-make/screens/make/cases.json`.
Exact styles, sizes and words of the main cases: `docs/briefs/courses-make-spec/<case id>.json` on branch `brief/courses-make-web` (`git fetch origin brief/courses-make-web`, then `git show FETCH_HEAD:docs/briefs/courses-make-spec/<case id>.json`). These exist for: start-1-tile-picked, name-filled, dates-filled, teacher-filled, price-filled, look-ready, done-live, resume-drafts, page-filled, page-raffle, page-finished, page-cancelled. For any other case, read the computed styles from your own build.
If a screen cannot match its picture, stop and report it. Do not choose another look.

## Prototype checklist

- [ ] Every entry of PAGE_CHANGES is in the app, for courses only.
- [ ] "Ask the organiser to book" goes to the organiser card.
- [ ] The raffle box and the entry sheet name class 1's date.
- [ ] Cancelled, one class off, finished and started pages.
- [ ] A weekly event, a one-day event and a festival look the same as before (pictures before and after).

## Rules

- Public repository: no secrets, no real names, no local paths, no person or team mentions in code, commits or the PR.
- No feature switch. Undo = revert the PR. Do not add, read or remove a flag for this work.
- Reuse what the app has. No new dependency. No edits to generated types. In JSX use HTML entities, not raw Unicode punctuation.
- Never test on a real organiser. Never merge, approve or apply anything. Never run `gh api`.
- Before the LAST push run: lint, the typecheck ratchet, all unit tests, `npm run check:integrity`, `AUDIT_STRICT=1 npm run check:images`, `npm run build`, and the event page tests in `tests/e2e/` that your files touch. Fix what your change broke; report a failure that main has too.
- PR body: "## Verified on real data" (say honestly what you could not check without a sign-in), "## Phone QA" (pictures at 390x844 beside the mockup, and nothing spilling sideways at 320 wide), the per-job CI table.
- End the PR body with a tap table (button | destination | prototype/OLD). Any OLD row = not done.

## Out of scope

Making a course (jobs 1 and 2). The winner's and the organiser's raffle screens (job 4). Lists, home cards, map and calendar. Any database change.

## Stop

Stop after the push and report: what is done, what is not, the test results, and anything you were unsure of. The last commit message ends with `[worker-done <ticket>]`.
