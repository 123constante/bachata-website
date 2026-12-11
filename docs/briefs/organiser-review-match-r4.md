# Brief: Review screen match, round 4 (foot hint line-height, 1 file)
Brief-version: 4
Branch: claude/organiser-review-match
Lane: normal, Sonnet. Repo 123constante/bachata-website. Same branch, same PR #3024. Push on top of head accfde2b2. Do NOT touch INVENTORY.md.
Size: 1 file, 2 lines

## Goal
Measured on the flag-on preview (390x844) after round 3: the only real difference left between the live Review screen and its frozen mockup is the foot hint line (`<p class="p3-ob-why">` under the foot): live 22.75px high, mockup 18px (so foot 107.75 vs 103). The `p` element gets its own line-height from a base style, so the `line-height: normal` set on the foot does not reach it. Fix that. Look only; flag OFF = today's screen exactly.

## Inventory first (no change this round)
Inventory-first step: INVENTORY.md already exists at the repo root on main and lists every field, state and option of this screen. Read it, do NOT write or overwrite it (round 1 clobbered it). This round adds no field, state or option: end the PR body with the coverage count "0 new fields, 0 new states, 0 GAP".

## Files
- src/modules/organiser/p3/onboarding/onboarding.css (ONLY this file)

## What to build
Add exactly one rule inside the existing `@container ob (min-height: 701px)` flagged block, next to the `.p3-ob[data-rm="on"] .p3-ob-foot` rule:

`.p3-ob[data-rm="on"] .p3-ob-foot .p3-ob-why { line-height: normal; }`

(Specificity must beat the base `p` line-height. If a computed-style check shows it still is not `normal`, raise specificity inside the same flagged scope only; do not use !important outside it.) Nothing else changes.

## Do NOT touch
INVENTORY.md, every density-exempt calendar file, src/components/ui/dialog.tsx, supabase/**, workflows, scripts/**, .env*, any other file.

## Done when
One push on the same branch; existing tests green; PR body keeps "## Verified on real data" and "## Phone QA" blocks; flag NOT enabled anywhere; last commit subject ends with the [worker-done ...] marker.
