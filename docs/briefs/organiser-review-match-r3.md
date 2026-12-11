# Brief: Review screen match, round 3 (line-height, 1 file)
Brief-version: 3
Branch: claude/organiser-review-match
Lane: normal, Sonnet. Repo 123constante/bachata-website. Same branch, same PR #3024. Push on top of head f6bd3d73c. Do NOT touch INVENTORY.md.
Size: 1 file, about 6 lines

## Goal
Measured on the flag-on preview (390x844): the live Review screen differs from its frozen mockup only because live text inherits line-height 1.4 while the mockup uses `normal`. Fix that. Look only; flag OFF = today's screen exactly.

Measured (live vs mockup, CSS px): card list 63.39 vs 61; row 53.39 vs 51; row title line 23.8 vs 23; row subtitle line 19.59 vs 18; foot 107.75 vs 103; foot hint line 22.75 vs 18.

## Inventory first (no change this round)
Inventory-first step: INVENTORY.md already exists at the repo root on main and lists every field, state and option of this screen. Read it, do NOT write or overwrite it (round 1 clobbered it). This round adds no field, state or option: end the PR body with the coverage count "0 new fields, 0 new states, 0 GAP".

## Files
- src/modules/organiser/p3/onboarding/onboarding.css (ONLY this file)

## What to build
Inside the existing flagged rules (shell rules stay inside the `@container ob (min-height: 701px)` block; layer rules stay outside it), set `line-height: normal` on:
- `.p3-ob[data-rm="on"] .p3-ob-row` (text children inherit it) and `.p3-ob[data-rm="on"] .p3-ob-row-txt span`
- `.p3-ob[data-rm="on"] .p3-ob-foot` (so the hint line under the foot inherits `normal`), and the foot hint element if it sets its own line-height (grep the hint class in OnboardingFlow.tsx; if it sets one in onboarding.css, override it inside the same flagged scope)
- the same for `.p3-ob-layer[data-rm="on"] .p3-ob-row` and `.p3-ob-row-txt span`
Do NOT change `.p3-ob-t` (24px/1.2) or `.p3-ob-m` (14px/1.4): they already match.

## Do NOT touch
INVENTORY.md, every density-exempt calendar file, src/components/ui/dialog.tsx, supabase/**, workflows, scripts/**, .env*, any other file.

## Done when
One push on the same branch; existing tests green; PR body keeps "## Verified on real data" and "## Phone QA" blocks; flag NOT enabled anywhere; last commit subject ends with the [worker-done ...] marker.
