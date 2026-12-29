Brief-version: 2
Branch: claude/courses-make-raffle
Design: https://claude.ai/artifact/NDNFFzTTcYhfRDVBCBS44D (owner said "build this" on 2026-12-29; frozen at commit bafd42c89) (the raffle WORDS below were not drawn; screens and layout stay as they are)

# Courses, web job 4 of 4: the raffle on a course is class 1 only

Size: 15 files, 500 lines

Runs at the same time as jobs 1, 2 and 3. No shared files. Its own PR; it can be merged first.

## Goal

A raffle winner who picks a course gets class 1 free, and knows it. The organiser sees one raffle on a course, on class 1, with one winner. The server already works this way; the screens still show every class.

## Start

A new branch `claude/courses-make-raffle` from `origin/main`.

## What main lacks

- The winner reads that the prize is class 1 of N -- grep: The rest of the course is not included
- One raffle per course on the organiser's raffle screens -- grep: raffleNightsFor

## Files

- `src/modules/raffle-win/model.ts`
- `src/modules/raffle-win/pick/*` : PickScreen.tsx, PickEventCard.tsx
- `src/modules/raffle-win/share/*` : ShareStep.tsx, sharePoster.ts, and ShareStep.test.tsx in its tests folder
- `src/modules/raffle-win/__tests__/model.test.ts`
- `src/modules/dancer-app/screens/home/homeRaffleWin.tsx`
- `src/modules/dancer-app/screens/home/raffleWinModel.ts`
- `src/modules/organiser/p3/events/raffle/*` : raffleModel.ts, RaffleParts.tsx, RaffleBox.tsx, RaffleSheet.tsx, and raffleBox.test.tsx in its tests folder
- `src/modules/organiser/p3/r4/R4Raffle.tsx`

If a file is not where this says, search for it by name. If you need a 16th file, stop and report.

## Server contract (live in production)

- Rows a winner can pick, and the winner's own locked date, carry three extra keys on a course only: `is_course: true`, `class_no` (1; `null` when that class is cancelled) and `class_count`. Other events do not have the keys.
- Only class 1 can be picked, and only until it starts. One winner per course. Refusals on a lock are the ones of today: `night_not_open` and `spot_taken`.
- `organiser_raffle_nights_v1` is unchanged. It still lists EVERY class of a course, with no sign that it is a course. So the website must hide classes 2 and later.
- The server treats a course with no price as pickable, so the raffle switch must not be offered on a free course.

## What to build

1. **Read the keys.** Parse `is_course`, `class_no`, `class_count` in both winner models as `isCourse`, `classNo`, `classCount`. Missing or odd values mean "not a course", never a crash.
2. **Pick screen.** A course row says "Course", a dot, "Class 1 of {N}", and under it "One free class. The rest of the course is not included." If `class_no` is null, leave the number out: "Course", a dot, "one free class".
3. **After the pick.** The locked card and the home card say "Class 1 of {N}", a dot, the date, then "You do not need to book. Show this at the door." On a course the home headings say "class" where they say "night" today.
4. **Share.** Text and poster: "I won a free class at {title}!". Every other event keeps "free night".
5. **Organiser.** One pure helper in raffleModel.ts, `raffleNightsFor(read, isCourse)`: on a course only class 1 is left (the earliest date), plus past dates that already have a winner. If class 1 is cancelled there is no free class: do not move it to class 2.
6. **Do NOT filter in raffleApi.ts or in parseRead.** The attendance screens (past events, who came, compare) read the same answer from the same store as their list of dates. They must keep every class. Add a test for that.
7. **Where to use it.** RaffleBox, RaffleSheet and R4Raffle. Find out whether it is a course inside RaffleParts.tsx, from the event's row on the home read (`useRowOnAnyPage`), so the editor and the night page need no edit. Until that is known, show the loading state, not every class. If home has loaded and has no row for this event (for example an admin looking at another page), do not stay loading: treat it as not a course. The sheet of class 2 or later says "The free class is class 1 only." with no button.
8. **One winner.** On a course the number of winners is one; no plus and minus. Words: "Winners can pick class 1 only, until it starts. One free class per course." When there is a winner: "{name} has a free place at class 1, {date}".
9. **The switch.** Not shown on a free course; it says "A free course has no raffle.". If a free course has it On, the only choice is to switch it Off. Off refused because of a winner: "A winner has a free class coming up, so you cannot switch it off yet." The series switch is owner only: the read still says `can_edit: true` to a manager, so use `read.role` (as `ownerOnly` in RaffleParts.tsx does) and the `view_only` reply; a manager sees "Only the page owner can do this.".

## Tests

- Winner: a course row, a course with `class_no` null, and a normal row; share words for both; an old answer without the keys.
- Organiser: an 8 class course shows one raffle; class 1 cancelled; class 1 started; a past class with a winner; a weekly event still shows every date.
- The raffle read itself still holds all 8 classes.
- Free course: no switch; free with the raffle On: can be switched Off.
- The existing raffle and winner tests stay green without weaker checks.

## Six situations

- Signed out: a winner opens the link and signs in as today, and then sees the course words; an organiser is sent to sign in as today.
- No signal: the pick list, the home card and the raffle screens keep their error state with Try again; a tap that did not reach the site says nothing changed.
- Reload or Back: the picked course and its class words come back from the server, not from memory.
- Second save: a second lock, or a class taken by someone else, gives today's words for `spot_taken` and `night_not_open` and the list again; two taps on the switch send one change.
- Account type: owner changes the raffle; a manager and a helper get what the server's view-only answer says; dancers see only the winner screens.
- Off or not loaded: raffle off shows the switch only; course not known yet shows loading, never every class; a free course shows no switch.

## The mockup and how to see it

No case draws the winner's pick, the winner's card or the organiser's raffle list for a course. The words above are the whole change: keep every layout, size and colour as it is. Three mockup cases show how the raffle is spoken about on a course: page-raffle, price-raffle-on, price-raffle-manager, in `prototype/courses-make/` at commit `bafd42c89` on branch `claude/courses-make-draw`:

```
git fetch origin claude/courses-make-draw
git worktree add ../courses-mockup bafd42c89
cd ../courses-mockup && npm ci && npx playwright install chromium
node prototype/courses-make/build.mjs ../courses-mockup-out
```

Then open `../courses-mockup-out/page.html#page-raffle`. If the new words do not fit a layout at 320 wide, stop and report.

## Prototype checklist

- [ ] Pick row, locked card, home card, share text and poster, on a course and on a normal event.
- [ ] Organiser: one raffle on a course, one winner, the class 1 line, the switch, the refusals.
- [ ] Attendance screens still list every class.
- [ ] Before and after pictures at 390x844 of a weekly event: no difference.

## Rules

- Public repository: no secrets, no real names, no local paths, no person or team mentions in code, commits or the PR.
- No feature switch. Undo = revert the PR. Do not add, read or remove a flag for this work.
- Reuse what the app has. No new dependency. No edits to generated types. In JSX use HTML entities, not raw Unicode punctuation.
- Never test on a real organiser. Never merge, approve or apply anything. Never run `gh api`.
- Before the LAST push run: lint, the typecheck ratchet, all unit tests, `npm run check:integrity`, `AUDIT_STRICT=1 npm run check:images`, `npm run build`, and the raffle walks in `tests/e2e/` that your files touch. Fix what your change broke; report a failure that main has too.
- PR body: "## Verified on real data" (say honestly what you could not check without a sign-in), "## Phone QA" (pictures at 390x844 beside the mockup, and nothing spilling sideways at 320 wide), the per-job CI table.
- End the PR body with a tap table (button | destination | prototype/OLD). Any OLD row = not done.

## Out of scope

The raffle box on the event page (job 3). The raffle switch while making a course (job 2). The admin raffle pages. Any database change.

## Stop

Stop after the push and report: what is done, what is not, the test results, and anything you were unsure of. The last commit message ends with `[worker-done <ticket>]`.
