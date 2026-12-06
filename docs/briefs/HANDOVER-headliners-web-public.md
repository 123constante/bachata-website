# Handover: headliners web public (slice 2 of 3)

Done: `FestivalHeadliners.tsx` (4-col grid, centred single act, bottom sheet via ui/sheet, View profile emits
`festival-lineup`), switch in `FestivalDetail.tsx` LINEUP (flag on AND headliners > 0, else old section untouched;
nothing renders while detail loads, as before), 9 vitest tests.
Fonts: page tokens (Bebas Neue / JetBrains Mono) instead of Barlow/Space Mono, per the brief's font note.
Left: slice 3; flag stays off until VITE_ENABLE_FESTIVAL_HEADLINERS=true.
tsc run (tsconfig.app.json): 0 errors in branch files.
Not verified: 390x844 browser walk with prod-shaped data; real-device tap/focus return.

## INVENTORY.md (review fix 1, fix-only)

| Item | Handled at | Note |
|---|---|---|
| Headliner photo | FestivalHeadliners.tsx:50-54 (`cssUrl`, 160px) | covered |
| No photo (initial) | FestivalHeadliners.tsx:53 | covered |
| Name | FestivalHeadliners.tsx:89 (fallback "Artist") | covered |
| Style line | FestivalHeadliners.tsx:90, sheet :108 | covered |
| Flag | FestivalHeadliners.tsx:55 (NationalityFlag) | covered |
| href / View profile | FestivalHeadliners.tsx:111-126 (hidden when no href, emits view) | covered |
| Flag off | showHeadlinersBlock :35 | covered |
| None picked | showHeadlinersBlock :35 | covered |
| Loading | FestivalDetail.tsx switch, nothing renders as before | covered |
| 1 act | :78 `is-one` | covered |
| 6 acts | :78-93 grid | covered, GAP: grid max width (fix 3), side padding stacked (fix 2) |
| Sheet open | :94-131 | covered, GAP: close button position (fix 4) |
| First paint of the block | :72 style as React text child | GAP: SSR escapes `>` and `'` (fix 1) |

Coverage: 12 covered / 13 total, 1 GAP at first paint; 3 covered items carry a layout gap.

Fix 1 done: style via dangerouslySetInnerHTML (sheet has no style tag), grid extra 16px removed, grid max-width 420 centred, close button right:12px top:8px. New SSR test failed on unfixed code, passes now (10/10).
tsc run on branch head: 0 errors in branch files (tsconfig.app.json). check:mojibake clean.
Not verified: 390x844 browser walk (avatar ~82px, close position), real-device.

## Fix 2 (PR #2915): photos share one top line

Done: added `align-self:start` to `.cinematic-festival .fh-cell` (FestivalHeadliners.tsx:16). Cells are buttons stretched to
the row height, and a button centres its content, so a two-line name pushed the row-mates' photos about 8px down.

### INVENTORY.md (fix 2, fix-only)

| State | Handled at | Note |
|---|---|---|
| No acts | showHeadlinersBlock :35 | covered, block not rendered |
| One act | :14-15 `is-one` flex, cell 25% wide | covered, single cell, align-self harmless |
| Many acts | :13 grid, :78-93 | covered, GAP fixed: cells now top-aligned (:16) |
| Two-line name | :16 `.fh-cell` | covered by the same fix, row-mates keep their top line |
| No photo | :19, :53 | covered, same avatar box, same top line |
| Sheet open | :94-131, `.fh-sheet` rules :23-31 | covered, unaffected (not a `.fh-cell`) |

Coverage: 6 covered / 6 total, 1 GAP (many acts, two-line name) fixed in this commit.
Not verified: 390x844 browser walk after the change; tsc and vitest see below.
