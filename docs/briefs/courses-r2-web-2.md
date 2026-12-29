Brief-version: 2
Branch: claude/courses-r2-words
Design: https://claude.ai/artifact/CQNrLUgFCQxBpqTAuuJgat (owner said "build this" on 2026-12-29; frozen at commit bd92d8bdf)

# Courses release 2, web job 2a: lists say "Course" (main lists)

Size: 14 files, 500 lines

## Files
src/lib/courseRowLabel.ts
src/lib/__tests__/courseRowLabel.test.ts
src/components/course/RowLines.tsx
src/components/seo/classes/ClassesTwoDoors.tsx
src/components/seo/LiveEventsSection.tsx
src/lib/coursesStartingSoon.ts
src/pages/Tonight.tsx
src/modules/home-map/cards/cards.tsx

Also the home-map file that builds the pin card, the "Courses starting soon" list component, and each one's read parser. No more than 14 files.

Runs at the same time as job 1 (branch `claude/courses-r2-draw`). No shared files: do not touch All dates, the event page's course ladder block or `p3/new/`.

## Goal

A newcomer can tell a course from any other row from the row alone.

## Start

The branch `claude/courses-r2-words` already exists and holds the mockup. Continue on it:
`git fetch origin && git checkout claude/courses-r2-words && git merge origin/main`. Do not start a new branch.

## What main lacks

- One shared mapping from the server's `course` object to the two lines -- grep: courseRowLabel

## The mockup

`prototype/courses-r2-labels/` (FROZEN at `bd92d8bdf`, never edit). Each file in `views/` is a changed copy of an app part; `views/RowLines.tsx` is the new part that draws the two lines; `screens.tsx` lists the 16 cases. Move the changes into the app files the views were copied from (diff each copy against the app file to see exactly what changed). The made-up `shared/labels.ts` does not move: the words come from the server facts.

This job does the first block of surfaces (Classes page, "Courses starting soon", Parties, London guide lists, Tonight, home and city-home rows, home tonight cards, map pin card). Job 2b does the rest after you. Full list: Classes page, "Courses starting soon", Parties, London guide lists, Tonight, home and city-home rows, home tonight cards, map pin card, venue list, organiser next nights, teacher list, DJ list, "Don't miss this week", embed (list and cards), share picture.

Pictures: `node prototype/courses-r2-labels/build.mjs <out>` then `walk.mjs <out>`. Exact styles: `docs/briefs/courses-r2-spec/labels/*.json` on branch `brief/courses-r2-web`. A screen that cannot match: stop and report it.

## Words (courses only; every other row stays exactly as today)

Line 1:
- not started (`first_date` after today, London): "Course &middot; starts Tue 5 Jan"
- running: "Course &middot; class 3 of 6"
- a fact missing (no `class_no`, extra class): "Course"

Line 2:
- not started: "6 classes, one a week" / "every 2 weeks" / "one a month"; picked dates: "6 classes"; unknown pattern: none
- `join_state` `open`: "You can still join"; `until`: "Join by <date>"; `one_class`: "You can still book one class"; `closed`: "Closed to new people"; `drop_in`: "Drop in any time"; missing: no line. Never guess.

Rows keep the time they show today. Level and "no partner needed" only where already shown. A row with no room (map pin card, share picture, embed) gets line 1 only.

## Server contract (live in production)

On course rows only, a `course` object; unknown facts are left out:

```json
{"run_no":1,"class_no":3,"class_count":6,"is_extra":false,"finished":false,"first_date":"2027-01-05","pattern":"week","join_state":"until","join_by":"2027-01-19"}
```

`pattern` is `week`, `fortnight`, `month` or `picked`.

| Read | Where |
|---|---|
| `get_calendar_events_v2`, `get_organiser_nights_v2`, `get_organiser_calendar_events_v1` | `meta_data.course` (Tonight drops `meta_data` today: keep it) |
| `get_map_events_v1`, `get_public_events_list_v2`, `get_organiser_next_occurrences_v1`, `get_profile_event_timeline_v2` | column `course`, null on other rows |
| `calendar_events_dto` (venue), `get_organiser_public_events_v1` | key `course`, left out on other rows |
| `public_courses_starting_soon_v1` | key `course`; it now also lists the next run while the earlier one is going, one row per course |

The share picture reads `event_view_p5`: find where the COURSE pill is drawn and use the facts that payload already has.

Parse it once in one pure file (`courseRowLabel(course, today)`); missing or odd values never crash and mean a plain row or "Course". Calendar files are not changed (owner decision).

## Tests

Table test of `courseRowLabel` for every line above, missing and odd values; a weekly class, a party and "Class, then party" rows unchanged on each surface; each read's parser keeps `course`.

## Six situations

- Signed out: all these pages are public.
- No signal: as today.
- Reload or Back: same page and place.
- Second save: n/a, nothing is saved.
- Account type: n/a, public.
- Off or not loaded: a missing course fact means the plain row as today, never blank.

## Rules

- Public repository: no secrets, no real names, no local paths, no person or team mentions.
- No feature switch. Undo = revert the PR.
- Reuse what the app has. No new dependency. No edits to generated types. HTML entities in JSX.
- Follow the chunk and first-load budgets (`perf-budgets.json`).
- Never merge, approve or apply. Never run `gh api`.
- Before the LAST push: lint, typecheck ratchet, all unit tests, `npm run check:integrity`, `AUDIT_STRICT=1 npm run check:images`, `npm run build`.
- PR body: "## Verified on real data", "## Phone QA" (390x844 beside the mockup, nothing spilling sideways at 320), a tap table if any tap changes.

## Out of scope

Signed-in Going lists (later job), search results (already say Course), calendar, any database change.

## Stop

Stop after the push and report done, not done, test results and anything unsure. Last commit message ends with `[worker-done <ticket>]`.
