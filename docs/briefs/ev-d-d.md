# Brief: ev-d D, the date test page's data
Brief-version: 2
Branch: claude/ev-d-d
Lane: normal, Sonnet.

Size: 3 files, 60 lines
Design: frozen specs `docs/briefs/ev-d-spec/ev-d-scope-sheet.json`, `ev-d-date-saved.json`, `ev-d-repeats-saved.json` in this branch. Grep them, do not read them whole.

## Goal
Three fixture cases show the same data as their frozen drawings. Test page only: no app screen changes.

## What main lacks
- repeats-saved: the Monday dates have no "not claimed" seed, so Sofia's "Not claimed" tag is missing -- grep `unclaimedKey` in r4/__fixtures__/eventFixture.tsx (seeded only `if (sid === BF)`).
- date-saved: the raffle tile shows a dash, not 12: the raffle night is seeded for 2026-12-19 only, the saved date is 2027-01-09. -- grep: raffleNewDate
- scope-sheet: Marco is listed twice (a session person and a pending invite). Real invites never add a session person. -- grep: withoutMarco

## Files
- src/modules/organiser/p3/r4/__fixtures__/eventDatesFixture.ts
- src/modules/organiser/p3/r4/__fixtures__/eventFixture.tsx
- src/modules/organiser/p3/r4/__fixtures__/__tests__/eventDatesFixture.test.tsx

## What to build
1. ev-d-repeats-saved: seed `unclaimedKey(occurrence, ...)` for its Monday dates.
2. ev-d-date-saved: seed the raffle night under 2027-01-09 too.
3. ev-d-scope-sheet ONLY: Marco is not a session person of the Beginners class; the invite row stays. Every other case keeps Marco as today (their frames show the "Marco Invited" chip on the timeline).
4. Test the three.

## Do NOT touch
- Any file outside `__fixtures__`. Any other case's data.

## Done when
CI is green. Commit, push, `[worker-done <ticket>]` in the last commit subject.
Read this brief with `git fetch origin brief/ev-d-d && git show FETCH_HEAD:docs/briefs/ev-d-d.md`. Never run `gh api`.

## INVENTORY.md step
In the last commit message body, list the three cases, each "covered" or "not covered: why", ending with a coverage count "N of 3 covered".

## Verified on real data
- Shapes surveyed: fixtures only.
