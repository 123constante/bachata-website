# BRIEF: organiser photo header, tuning round (match mockup exactly)

Brief-version: 2

Size: 2 files, under 80 lines.
Branch: `claude/organiser-photo-header` (existing PR #3037, push to it; no new PR). Files: `src/pages/OrganiserHeroM.tsx` and `src/pages/__tests__/OrganiserHeroM.matrix.test.tsx` ONLY. More than that: STOP and say so. Switch `organiserPhotoHeader` stays OFF.
Mockup FROZEN (owner click 2026-12-11, v4). Spec: `docs/design/organiser-header/<case>.md` and `mockup-source.html.md` (on the PR branch). Spec wins over this brief.

## Do-not-start check
`src/pages/OrganiserHeroM.tsx` exists on the branch and `OrganiserProfile.tsx` still imports it behind `flags.organiserPhotoHeader`. If not, STOP.

## What main lacks
- The hero on the PR branch is about 2px lower than the mockup at the same x position. -- #3037
- The blurred backdrop is darker on the right edge than the mockup, cause unknown. -- #3037

## Inventory
Before code write `INVENTORY.md` in the scratchpad (not committed): each box of the hero (spacer, picture layer, backdrop, scrim, text) with its height/offset in the code vs the spec case file. End with `coverage: covered N of M, GAP K`.

## Problem
Live hero (390x844 phone, crop of hero) vs mockup re-render differs 2% to 17% of pixels (limit 0.5%). Looks the same by eye. Two causes found:
1. Vertical offset: live logo sits about 2px lower than the mockup at the same x. Find which box (spacer, picture layer, padding, border, line-height) adds 2px versus the mockup CSS in `mockup-source.html.md` and fix it to the spec value.
2. Right edge: in the wide-logo "whole on blurred dark copy" case, the live blurred backdrop is darker towards the right edge than the mockup, though the mask CSS reads identical. Check in this order: page width vs scrollbar (100vw vs 100%), parent `overflow`, the scrim/gradient layer width, `filter: blur` bleed clipped by an `overflow:hidden` parent, transform-origin of the half-speed layer, backdrop image sized by `cover` against a different box than the mockup.
Also check the nit: picture layer is 390 square but the spacer is 290; confirm no clip for a no-bio short-name organiser.

## Files
- `src/pages/OrganiserHeroM.tsx` (new on main; exists on PR #3037 branch)
- `src/pages/__tests__/OrganiserHeroM.matrix.test.tsx` (new on main; exists on PR #3037 branch)

## Rules
Fix the cause, do not paste magic offsets. No `position: fixed`. Keep the failure-list tests green; add one test that pins the corrected value (the 2px box) and one for the right-edge cause. Copy unchanged. HTML entities in JSX.

## Done
`npx tsc --noEmit -p .` clean in touched files; `npm run test:unit` green for the two files; `npm run check:mojibake` clean. Push to the branch. Update the PR body `## Phone QA` with what changed (keep other sections). Say plainly what you could not verify (no pixel diff on your side; the checker compares after your push).
