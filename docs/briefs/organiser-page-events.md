# Brief: Organiser page: new look, event sections
Brief-version: 2
Branch: claude/organiser-page-look
Lane: normal, Opus. Repo 123constante/bachata-website. One PR (both jobs share this branch and PR).
Size: 8 files, 800 lines
Design: https://claude.ai/artifact/VQctYWofwMezMEGeazZTp1 (same page in the repo: the drawing folder prototype/organiser-page/)

## Goal
Job 2 of 2. Next events, dates list and Past events to the drawing, with the data rules in FEATURE.md.

## Inventory first
Read INVENTORY.md in the drawing folder and report coverage in the PR body: N of M items covered, naming any not covered.

## Spec
The drawing folder is the WHOLE spec: its HTML page, paths.json (how each case is reached), spec/*.json (exact computed CSS, boxes, text per case) and spec/*.png, and FEATURE.md (journeys, data sources, grid, silent decisions D1-D7, done sentences). Build from these files, never from this summary. 390 matches exactly; 1280 follows the drawing's computer view. Nothing spills sideways at 320. HTML entities in JSX, never raw Unicode punctuation.

## What main lacks
- extends: swipeable Next events cards, merged multi-day events, 100-date cap, 6 past cards -- grep: OrganiserProfile

## Files
- src/pages/OrganiserProfile.tsx
- src/modules/profile/NightsCard.tsx
- src/modules/profile/PastHighlights.tsx
- src/modules/profile/PastFullList.tsx
- src/modules/profile/organiserPublicProfile.ts
- src/modules/profile/organiserStatsByFeed.ts
- src/modules/profile/organiserStats.ts
- app/routes/organiser.loader.test.ts
(Tests for these files may be edited or added beside them.)

## What to build
1. Upcoming rows are one per day: merge by occurrence_id BEFORE grouping and stats, so a 3-day festival is one card with a date range, counted once (also in past).
2. Upcoming cap 20 to 100. A capped list says "Next 100 dates", never a total, plus "Showing the next 100 events". Update the tests that pin 20 (organiser.loader, organiserPastWindow, nightsCityWording).
3. Next events: swipeable row of cards (flyer or name tile, date, venue, Course, "N dates" opening the dates sheet). No names under cards, no month dividers, no countdown chips.
4. Nothing coming up: hide the whole section for everyone, and the Next night tile (owner choice: includes the owner's Create button there and Browse events).
5. Past events: year chips, 6 cards date and venue only, See all N and Show less; year shown on past dates.
6. Events hosted = past non-cancelled dates, last 2 years, shown from 1 up.
7. Failed feed: Events didn't load / Past events didn't load, each with Try again.

## Prototype checklist
- [ ] Next events title and swipeable cards; card opens /event/:id?occurrenceId=
- [ ] Course label; N dates button opens the dates sheet; rows open the date; Close
- [ ] Next 100 dates + Showing the next 100 events
- [ ] No flyer: name tile
- [ ] Past events title, year chips, cards, See all N, Show less
- [ ] Events didn't load + Try again; Past events didn't load + Try again
- [ ] Nothing coming up: no Next events section
- [ ] Computer view: side column and card grid
Rule: any tap that leaves the drawing's behaviour (old screen) = not done. End the PR body with a tap table (button | destination | prototype/OLD); any OLD row = not done.

## Do NOT touch
Density-exempt calendar files, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, the drawing folder, any file not listed under Files except tests.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: public page; no owner controls; claim line as today.
- No signal: each failed feed shows its retry line in its own section; the rest still works.
- Reload or Back: same page renders again; year chip and See all reset as today.
- Second save: n/a because this page saves nothing new.
- Account type: owner and manager keep every edit control (pencils, Create event, Complete your page).
- Off or not loaded: no new switch. The new look does not depend on organiserPhotoHeader; leave that flag and its org-look class logic in place.

## Done when
Done sentences 1-9 in FEATURE.md are each true and tested.
One EARLY checkpoint push, then the final push. PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.
