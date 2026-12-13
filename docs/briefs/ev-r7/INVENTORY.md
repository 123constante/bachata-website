# Inventory: ev r7 A last CSS gaps (files under src/modules/organiser/p3/v2/)

| # | Selector | file:line (main) | Used by | Screens styled |
|---|----------|------------------|---------|----------------|
| 1 | `.nb-root .nb-facts` | nightBody.css:25 | OneOffBody.tsx:123, EveryShell.tsx:29 | one-off event page, every-week event page (night body) |
| 2 | `.nb-root .nb-tag` | nightBody.css:16 | NightBody.tsx:64 (person pill tag) | night body, lineup/person pills |
| 3a | `.nh-av` | nightHub.css:5 | NightHub.tsx:38 (shell only) | night hub "going" row |
| 3b | `.nh-going b` | nightHub.css:4 | NightHub.tsx:36-37 (shell only) | night hub "going" row |
| 3c | `.nh-chev` | nightHub.css:8 | NightHub.tsx:44 (shell only) | night hub "going" row |
| 4 | `.evs-ask` (hardened) | eventStatus.css (new, beside `.evs-p` hardened rule) | EventStatusSheets.tsx:31 | tonight sheet |
| 5 | `.evs-sheet .evs-ghost` | eventStatus.css:21 | EventStatusSheets.tsx:83,100,124,130,136,161,182 | pause/keep/cancel/remove/blocked sheets |
| 6 | `.evs-page .evs-share` | eventShell.css:19 | EventShell.tsx:129 | event page footer Share button |

Coverage: 8 of 8 selectors covered, 0 GAPs. Note: `.nb-facts`/`.nb-tag` are scoped only by `.nb-root`, so they also apply where NightBody renders without the flag; the brief fixes them as written. `eventShell.css` was found at v2/eventShell.css.
