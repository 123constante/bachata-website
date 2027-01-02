# Brief: Organiser page: new look, top half
Brief-version: 2
Branch: claude/organiser-page-look
Lane: normal, Opus. Repo 123constante/bachata-website. One PR (both jobs share this branch and PR).
Size: 6 files, 700 lines
Design: https://claude.ai/artifact/VQctYWofwMezMEGeazZTp1 (same page in the repo: the drawing folder prototype/organiser-page/)

## Goal
Job 1 of 2. Restyle the top of /organisers/:id to the drawing: cream on soft dark, gold section titles, DM Serif Display name, Oswald numbers and dates. Job 2 does the event sections.

## Inventory first
Read INVENTORY.md in the drawing folder and report coverage in the PR body: N of M items covered, naming any not covered.

## Spec
The drawing folder is the WHOLE spec: its HTML page, paths.json (how each case is reached), spec/*.json (exact computed CSS, boxes, text per case) and spec/*.png, and FEATURE.md (journeys, data sources, grid, silent decisions D1-D7, done sentences). Build from these files, never from this summary. 390 matches exactly; 1280 follows the drawing's computer view. Nothing spills sideways at 320. HTML entities in JSX, never raw Unicode punctuation.

## What main lacks
- extends: poster look for the organiser page (top, stats, contact card, team, claim line) -- grep: OrganiserProfile

## Files
- src/pages/OrganiserProfile.tsx
- src/pages/OrganiserHeroM.tsx
- src/pages/organiserPhoneLook.css
- src/modules/profile/OrganiserGetInTouch.tsx
- src/modules/profile/OrganiserStatsStrip.tsx
- src/modules/profile/OrganiserTeamSection.tsx
(Tests for these files may be edited or added beside them.)

## What to build
1. Load DM Serif Display and Oswald for this page the way other pages load their fonts (see djPageTheme.ts and decorativeFonts.ts).
2. Page background, top (logo, name, city and type, Managed badge, about with More) as drawn, not all capitals.
3. Stats strip: Next night, Events hosted, Since. Rules in FEATURE.md D4.
4. One "Contact" card: rows WhatsApp, Call, Instagram @handle, website without https; no underline, no copy button, no email. Keep today's link builders. Drop the old .org-look contact !important rules.
5. Team, section titles 20px, claim line under past events for unclaimed only (all claim states keep working, D5), report link.
6. Section order unchanged; contacts first. Spacing exactly as the spec (24px sides).

## Prototype checklist
- [ ] Logo, or initials when there is none
- [ ] Name in DM Serif Display, city and type line
- [ ] Managed by the organiser badge; About with More
- [ ] Stats: Next night, Events hosted, Since (each hidden per D4)
- [ ] Owner view: Complete your page card and Add them button; pencils
- [ ] Contact title and 1 card; rows Message on WhatsApp, Call, Instagram, Website; each opens outside
- [ ] Hidden phone: no WhatsApp or Call row, no number anywhere
- [ ] Contact details didn't load + Try again
- [ ] This page didn't fully load + Try again
- [ ] The team title, faces, tap to /dancers/:slug; Couldn't load the team + Try again
- [ ] Is this your page? Claim it
- [ ] Something wrong on this page? Tell us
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
Live page top half matches the spec at 390; existing tests green or updated with a stated reason.
One EARLY checkpoint push, then the final push. PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.
