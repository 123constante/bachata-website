# BRIEF: dancer group box, red check dancer-area-isolation (PR #2931)

Brief-version: 2
Size: 3 files, 10 lines
Repo: bachata-website. Push to `claude/dancer-group-box-s2` (PR #2931, head b1e6c1023). No new PR. Do not merge or approve. Stop after the push and report.

## What main lacks
- extends: the open PR fails `npm run check:dancer-area-isolation` with 3 violations. -- #2931

## Files
- docs/design/dancer-group-box/HANDOVER.md (move to docs/handover/dancer-group-box-HANDOVER.md)
- docs/design/dancer-group-box/INVENTORY.md (move to docs/handover/dancer-group-box-INVENTORY.md)
- src/lib/featureFlags.ts (restore to the merge-base version)

## Steps
1. `git mv` the two docs. Do not rewrite their text.
2. Remove the `dancerRateAndGroup` entry and its comment from `src/lib/featureFlags.ts`. Nothing reads it; the switch is read in `partyWeekApi.ts`. If something does read it, stop and report.
3. Do not edit the check script or its allow-list.
4. Do not edit any screen, test or other file.

## Checks
`npm run check:dancer-area-isolation` exits 0, typecheck 0 errors, nights tests green.
Inventory step: none, no screen changes.
