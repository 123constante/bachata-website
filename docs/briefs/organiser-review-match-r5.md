# Brief: Review screen match, round 5 (title tracking, arrows; 1 file)
Brief-version: 5
Branch: claude/organiser-review-match
Lane: normal, Sonnet. Repo 123constante/bachata-website. Same branch, same PR #3024. Push on top of head fe8629e46. Do NOT touch INVENTORY.md.
Size: 1 file, about 4 lines

## Goal
After round 4 the flag-on Review screen is within 0.344% of its frozen mockup. An independent reviewer still sees three visible differences. Measured at 390x844, 2x screenshots (device px, mock vs live):
- Title "1 thing left": width 225 vs 204 (live 10.5 CSS px narrower). Cause: global `h1 { letter-spacing: -0.04em }` in src/index.css (base layer). Mockup `.t` sets no letter-spacing (normal).
- Back arrow: ink box 11 wide x 17 tall (mock) vs 11 x 20 (live), live visibly thinner. Mockup draws a bold "‹" text glyph at 22px; live draws an svg chevron.
- Row chevron (Contact number card): ink box 9x15 at x 703 (mock) vs 9x16 at x 698 (live): live sits 2.5 CSS px too far left and looks thinner.

## Inventory first (no change this round)
Inventory-first step: INVENTORY.md already exists at the repo root on main and lists every field, state and option of this screen. Read it, do NOT write or overwrite it (round 1 clobbered it). This round adds no field, state or option: end the PR body with the coverage count "0 new fields, 0 new states, 0 GAP".

## Files
- src/modules/organiser/p3/onboarding/onboarding.css (ONLY this file)

## What to build
Inside the existing flagged rules only (shell rules inside `@container ob (min-height: 701px)`, layer rules outside):
1. `.p3-ob[data-rm="on"] .p3-ob-t`: add `letter-spacing: normal;`.
2. `.p3-ob[data-rm="on"] .p3-ob-back svg`: height must be about 8.5 CSS px of ink (was 10 at 15px box). Use `width: 15px; height: 13px;` with `preserveAspectRatio` is NOT available from CSS, so instead keep the box square and shrink to `width: 13px; height: 13px; stroke-width: 2.6;` then check the measured ink: target about 11x17 device px (5.5x8.5 CSS) and darker (ink similar to mock 65 vs live 51). Adjust size/stroke within 12-14px / 2.2-3 until the ink box is 11 +-1 wide and 17 +-1 tall.
3. `.p3-ob[data-rm="on"] .p3-ob-row > svg`: add `transform: translateX(2.5px);` and raise `stroke-width` from 1.8 to 2.2 (mock ink 33 vs live 27). Same two changes on `.p3-ob-layer[data-rm="on"] .p3-ob-row > svg`.
Measure with a headless browser screenshot at 390x844 deviceScaleFactor 2 on the flag-on preview if you can; if not, say so under Not verified.

## Do NOT touch
INVENTORY.md, every density-exempt calendar file, src/components/ui/dialog.tsx, supabase/**, workflows, scripts/**, .env*, src/index.css (global h1 stays as is; fix only inside the flagged scope), any other file.

## Done when
One push on the same branch; existing tests green; PR body keeps "## Verified on real data" and "## Phone QA" blocks; flag NOT enabled anywhere; last commit subject ends with the [worker-done ...] marker.
