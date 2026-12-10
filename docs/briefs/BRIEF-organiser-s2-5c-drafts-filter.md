# BRIEF S2.5c: "See all drafts" opens My events filtered to Draft, and Delete is 44px

Size: 4 files, 250 lines.
Branch: `claude/organiser-s2-5c-drafts-filter`. One PR, max 5 files, 250 lines. Switch `organiserDraftV2` (OFF at merge; OFF must render byte-identical to main).
Owner chose both fixes (2026-12-10, click). Follow-up to S2.5a (#2970) and S2.5b (#2971), both merged.

Design: owner-picked look 1 mockup, https://claude.ai/artifact/6bB1U9V7puco2Y9MF9diVH (Delete on each). The filter line and the "Show all events" button have no mockup: reuse the My events `NOTE` text style and the 48px bordered button style of "See all drafts" (`ALL` in DraftsBox.tsx), invent nothing else; the owner's walk checks them.

## Do-not-start check
`src/modules/organiser/p3/r4/DraftsBox.tsx` and `R4EventsV2.tsx` exist on main with `DEL` styles and `r4-drafts-all`. If not, STOP and say so.

## Inventory first (before any code)
Write `INVENTORY.md` in the scratchpad (not committed): every place Delete is styled (`DraftsBox.tsx` DEL, `R4EventsV2.tsx` DEL, any matrix test that asserts 48), how `R4EventsV2.tsx` builds `week`, `later`, `past` and `shown`, and how `P3_PATHS.events` is routed (does the route keep a query string). Paste the table in the PR body under `## Inventory`. End with `coverage: covered N of M, GAP K`.

## Change 1: Delete 44px
In `DraftsBox.tsx` and `R4EventsV2.tsx`, the Delete button `minHeight: 48` becomes `minHeight: 44`. Nothing else about the button changes (2px #b3261e border, radius 12, 15px, 700). Update tests that assert 48 for Delete only. The row open button (48) and "See all drafts" button (48) stay.

## Change 2: Draft filter on My events
- `DraftsBox.tsx` "See all drafts (N)" navigates to `P3_PATHS.events` plus `?show=drafts`.
- `R4EventsV2.tsx`: when `flags.organiserDraftV2` is ON and the URL has `show=drafts`, list ONLY rows with `r.draft` (all of week, later and past; past rows shown without the Past toggle). Put one line above the list: "Showing drafts only" and one 48px button "Show all events" that removes the query. Use the existing router search-param hook the app already uses; no new dependency.
- When the filter is on and no draft is left (all deleted): show "No drafts left." and the "Show all events" button (an empty state that says what the person can do).
- A bad value (`show=xyz`) is ignored (full list). Switch OFF ignores the param completely.
- Do not change how `week`, `later`, `past` are built, the Delete flow, the owner note, or the `upcoming` filter. Do not touch the sales-off card or the unsaved-back sheet.

## Failure list (test each, name each test in the PR body)
switch OFF with `?show=drafts` = main output; filter ON with 0 drafts; delete the last draft while filtered; non-owner rows still show the owner note; `show=xyz`; filter ON then "Show all events" restores the full list; Delete height 44 on both screens.

## Files
`DraftsBox.tsx`, `R4EventsV2.tsx`, one new matrix test `draftsFilter.matrix.test.tsx`, existing tests that assert 48, nothing else. More than 5 files or 250 lines: STOP and say so in the first line of the PR body.

## Done
`npx tsc --noEmit -p .` 0 errors in touched files; `npm run test:unit -- src/modules/organiser/p3` green; `npm run check:mojibake` clean. PR body filled in place: `## Verified`, `## Not verified`, `## Inventory`, `## Verified on real data` (shape counts from S2.5b's survey are fine to cite, say so), `## Phone QA` (390x844, 360, 430; say plainly what you could not walk). No "TO FILL". Use HTML entities in JSX, never raw Unicode punctuation.
