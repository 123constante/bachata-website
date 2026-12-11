# Brief: Review screen match, round 6 (arrow and chevron weight; 1 file)
Brief-version: 6
Branch: claude/organiser-review-match
Lane: normal, Sonnet. Repo 123constante/bachata-website. Same branch, same PR #3024. Push on top of head 9ee7310d0. Do NOT touch INVENTORY.md.
Size: 1 file, about 3 lines

## Goal
After round 5 the flag-on Review screen is within 0.018% of its frozen mockup, title width and chevron x are exact. An independent reviewer still sees two visible differences. Measured at 390x844, 2x screenshots (device px, mock vs live):
- Back arrow: ink box 11x17 at y 50-66 (mock) vs 11x18 at y 48-65 (live); ink pixels 65 vs 58. Live is 1.5 CSS px too high and a little lighter.
- Row chevron (Contact number card): ink 9x15 at y 328-342, 33 ink pixels (mock) vs 9x16 at y 326-341, 28 ink pixels (live). Live is 1 CSS px too high and looks thinner and lighter.

## Inventory first (no change this round)
Inventory-first step: INVENTORY.md already exists at the repo root on main and lists every field, state and option of this screen. Read it, do NOT write or overwrite it (round 1 clobbered it). This round adds no field, state or option: end the PR body with the coverage count "0 new fields, 0 new states, 0 GAP".

## Files
- src/modules/organiser/p3/onboarding/onboarding.css (ONLY this file)

## What to build
Inside the existing flagged rules only:
1. `.p3-ob[data-rm="on"] .p3-ob-back svg`: add `transform: translateY(1px);` and raise stroke-width a little (2.6 to about 3) so ink pixels reach about 65 while the box stays 11 +-1 x 17 +-1.
2. `.p3-ob[data-rm="on"] .p3-ob-row > svg` and `.p3-ob-layer[data-rm="on"] .p3-ob-row > svg`: change transform to `translate(2.5px, 0.5px)` and raise stroke-width 2.2 to about 2.6; colour must be a touch darker than now (try `color: var(--mut)` kept but stroke 2.6; if ink still below 33, use `color: var(--fg)` with `opacity: .6`).
Measure with a headless browser at 390x844 deviceScaleFactor 2 on the flag-on preview if you can; if not, say so under Not verified. Stop once ink boxes are within 1 device px and ink pixels within 3 of the mock.

## Do NOT touch
INVENTORY.md, every density-exempt calendar file, src/components/ui/dialog.tsx, supabase/**, workflows, scripts/**, .env*, src/index.css, any other file.

## Done when
One push on the same branch; existing tests green; PR body keeps "## Verified on real data" and "## Phone QA" blocks; flag NOT enabled anywhere; last commit subject ends with the [worker-done ...] marker.
