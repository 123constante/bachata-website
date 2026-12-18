# Handover: event page round 2 (claude/event-going-r2) -- job 6 (finish5.md), review fixes

## Done (job 6)
1. BLOCKER fixed: RsvpBlock `whosGoingBox` shows the no-profile pop-up only when `viewer.kind === 'no_profile'`; a finished / unknown viewer refused as `profile_incomplete` gets `view.words ?? GOING_COPY.unfinishedGeneral` and "Finish your profile". New table test (whosGoingBox.test.tsx) failed 2/2 on the unfixed code, passes now.
2. Cancelled night: "Dance level at the Social" heading above the badge (BentoPage LevelSlot; same classes as LevelRatingPrompt, inline so the lazy chunk is not pulled in). derivedBadgeGating guard updated to the new shape.
3. No TICKETS bar while the page loads (`showBar` + `!isLoading`). The `loading` screen-check case is the GOING LIST loading on a loaded page, so the bar stays there by design (excepted with that reason). If the owner wants the bar hidden while the going list loads, that couples tickets to going: needs an owner click.
4. Own face "Y": a real difference, not a matcher artifact (spec `face ph` = empty grey rgb(139,143,156) 46px circle; built drew a coloured circle with "Y"). Fixed: viewer's own face with no photo is an empty #8b8f9c placeholder. tapped-going and ended-went now match. (EveryoneGrid's sheet still draws "Y" for the viewer's card; not in this brief's files.)
5. Exceptions written with reasons (scripts/screen-check.event-r2.cases.mjs), all listed in finish5 item 5, plus ended-went "You went" width (same Inter cause as "You're going").
6. Share target: GlobalLayout hero sub-header row z-10 -> z-20. Hit test on the event page share button: before, the bottom edge was not hittable (title on top); after, all 5 probe points hit. Walked /organisers, /venues, /dancers, /tonight at 390 against prod data before/after: 0 layout boxes moved on organisers/venues/dancers/tonight from the change (differences between runs are only animated header/hero elements: chrome-bob, animate-ping, bobbing emoji; none in the breadcrumb row).
7. Screen-check full run: 30 staged, 29 match. typecheck 0 errors; vitest (event-page, going, layout, rsvpBlock) 985 passed; check:mojibake clean; knip: nothing in touched files.

## Left
- PR #3486 body: paste docs/handover/event-going-r2-pr-body.md (no GitHub API from this worker). Both body checks exit 0 on it.
- cancelled `span.big "18"` colour 165,148,116 vs 216,204,176 (dimmed cancelled date tile, owner accepted as is in job 4; not excepted in the runner). One exception line closes it.
- Not run to the end: full `npm run test:unit` (stopped at 10 min); `npm run lint` has 6 failing links, none in touched files; pre-ship.
- INVENTORY.md coverage extension (brief "Inventory first") NOT done this job; coverage count from screen-check: 29 of 30 cases matched.
- tsc run on 8edb56a (npm run typecheck, tsconfig.app.json): 0 errors.
