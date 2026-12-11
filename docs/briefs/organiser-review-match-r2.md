# Brief: Review screen match, round 2 (fixes from independent review)
Brief-version: 2
Branch: claude/organiser-review-match
Lane: normal, Sonnet. Repo 123constante/bachata-website. Same branch, same PR #3024. Push on top of head 0653cf020. Do NOT touch INVENTORY.md (already restored; step 0 of the first brief is void).
Size: 4 files, 40 lines

## Goal
Fix three findings from the independent review of round 1. Look only; flag OFF = today's screen exactly (flag `organiserReviewMatch`, Vite `VITE_ENABLE_ORGANISER_REVIEW_MATCH`).

## What main lacks
- ObSheet prop rm -- grep: data-rm in ObShell.tsx

## Files
- src/modules/organiser/p3/onboarding/onboarding.css
- src/modules/organiser/p3/onboarding/ObShell.tsx
- src/modules/organiser/p3/onboarding/OnboardingFlow.tsx (one attribute only)
- src/modules/organiser/p3/onboarding/__tests__/reviewMatch.flag.test.tsx

## What to build
1. Fit steps must still win on short phones. In onboarding.css wrap all `.p3-ob[data-rm="on"] ...` rules in `@container ob (min-height: 701px) { ... }` (the shell is the `ob` container; the rules target its descendants).
2. The "Show all" sheet is portalled to body (outside `.p3-ob`), so it gets none of the row styles. In `ObSheet` (ObShell.tsx) add optional prop `rm?: boolean` and set `data-rm={flags.organiserReviewMatch && rm ? 'on' : undefined}` on the `.p3-ob-layer` div. In OnboardingFlow.tsx pass `rm` ONLY on the `ObSheet` with `testId="p3-ob-sheet-review"` (about line 1104). In onboarding.css add the same row rules for the layer, NOT in a container query (the layer is outside the container): `.p3-ob-layer[data-rm="on"] .p3-ob-row > svg`, `.p3-ob-row`, `.p3-ob-row-txt`, `.p3-ob-row-txt span`, with the same values as the shell versions.
3. Remove the invented `line-height: 1.3` (row) and `line-height: 1.25` (row-txt span) from the rules: the mockup sets none, so leave line-height as it is today.
4. Test: add one case to reviewMatch.flag.test.tsx: `ObSheet` with `rm` and flag on has `data-rm="on"` on `.p3-ob-layer`; with flag off, or without `rm`, no `data-rm`.

## Do NOT touch
INVENTORY.md, every density-exempt calendar file, src/components/ui/dialog.tsx, supabase/**, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
One push on the same branch; tests green; PR body keeps "## Verified on real data" and "## Phone QA" blocks; flag NOT enabled anywhere; last commit subject ends with the [worker-done ...] marker.
