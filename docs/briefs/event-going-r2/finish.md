# Event page round 2: finish the job on PR #3486 (look change, no switch)

Brief-version: 2
Branch: claude/event-going-r2
Fix-of: #3486
Size: 12 files, ~500 lines (finishing one screen, cannot be split)
Model: sonnet
Base: the branch head a264ede8c (merge origin/main if it moved)
Design: docs/design/event-going-r2/mockup.md on branch brief/event-going-r2 (frozen, owner said "build this")

## Inventory first
Before editing, write INVENTORY.md listing every field, state and element of the top of the page (spec case cited, GAPs listed) with a coverage count. Put the count in the PR body; keep the file out of the commit.

## Read first
- `docs/handover/event-going-r2.md` on this branch (what is done, what is left).
- The first brief and spec: `git fetch origin brief/event-going-r2`, then `git show FETCH_HEAD:docs/briefs/event-going-r2/brief.md` and `FETCH_HEAD:docs/design/event-going-r2/spec/_index.json`. All rules of the first brief still apply. Never run `gh api`.

## Left to do (in this order, push after each with [skip preview])
1. Red CI. Read each failing test before changing it; fix the code if the test shows a real break, update the test if the frozen design changed the behaviour. Never delete a test's intent without a replacement.
   - `tests/client/ticketLeadPage.matrix.test.tsx`: 15 of 38 fail (find the cause first).
   - `tests/regression/today/eventRsvp.today.test.tsx`: 20 of 44 fail.
   - `tests/client/rsvpBlock.test.tsx`: 5 of 18 fail.
   - Run `npm run test:unit` fully; both CI shards were red.
   - knip: `src/components/ShareButton.tsx` is now unused. Delete it if nothing imports it. Check `VenueFeedbackSheet` too.
2. Look: match the date, city/promo, venue, flyer and action boxes to the spec JSON (colours, px sizes, radii, gaps, text). The existing blocks keep their old tile styles today. Use explicit px sizes. Change the block components only where the event page uses them.
3. Write `scripts/screen-check.event-r2.cases.mjs` (docs/screen-check.md) and run it until exit 0 on the changed parts. Exceptions only as the first brief allows. Never edit the comparer. All network stubbed.
4. Browser walk at 320, 390, 768, 1280: long venue name and address wrap, share icon position does not cover anything.
5. Test that closing the going pop-up stores no intent (RsvpBlock level).
6. tsc, npm run lint, knip, check:mojibake.

## Done
PR #3486 title without PARTIAL (if you can edit it), body: coverage count, final screen-check output, anything not matched and why. Delete `docs/handover/event-going-r2.md` when nothing is left.

## What main lacks
- changes: top of the event page as boxes, screen-check cases for it -- grep: Dance level at the Social

## Files
src/modules/event-page/bento/EventTopBoxes.tsx
src/modules/event-page/bento/BentoPage.tsx
src/modules/event-page/bento/blocks/DateBlock.tsx
src/modules/event-page/bento/blocks/CityBlock.tsx
src/modules/event-page/bento/blocks/VenueBlock.tsx
src/modules/event-page/bento/blocks/CoverBlock.tsx
src/modules/event-page/bento/blocks/RsvpBlock.tsx
src/components/ShareButton.tsx
tests/client/ticketLeadPage.matrix.test.tsx
tests/client/rsvpBlock.test.tsx
tests/regression/today/eventRsvp.today.test.tsx
scripts/screen-check.event-r2.cases.mjs
