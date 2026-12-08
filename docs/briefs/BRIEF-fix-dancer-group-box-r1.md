# BRIEF: dancer group box, review fixes (PR #2931)

Brief-version: 2
Size: 2 files, 90 lines
Repo: bachata-website. Push to `claude/dancer-group-box-s2` (PR #2931, head 59bfcedd4). No new PR. Do not merge or approve. Stop after the push and report.

Spec: branch brief/dancer-group-box-s2, docs/briefs/BRIEF-dancer-group-box-s2.md.
Review: branch claude/review-2931-r1, docs/review/2931-r1.md (nits 1, 2, 3, 4, 5).
All changes apply with the switch ON only. Switch OFF must stay exactly as on main.

## First step: inventory before building
Read `docs/design/dancer-group-box/INVENTORY.md` on the branch and the review. Change that file only if a state in it changes.

## What main lacks
- extends: the open PR still has the review nits below. -- #2931

## Files
- src/modules/dancer-app/screens/nights/PartyWeekPicker.tsx
- src/modules/dancer-app/screens/nights/__tests__/partyWeekPicker.test.tsx

## Fixes
1. City list still loading: show one disabled `Join the group` button, no city name, no `Other city`. City list failed: keep today's fallback.
2. Two or more active cities, states in / open: keep today's `<City> group.` and `<City> group is open` words next to the new lines.
3. Chat open (state open or chatExists) with fewer than 7 joined: the count line says `N joined` (not `N of 7 joined`) and no block is dashed or pulsing.
4. The `pop` animation plays once per join: switching day and back does not replay it.
5. Add tests that fail when: `closesAt` is ignored (use a closes_at weekday different from date+1); the once-per-mount open confetti guard is removed; the unmount timer cleanup is removed. Add one test each for fixes 1 to 4.

## Checks
Typecheck and the touched tests green.
