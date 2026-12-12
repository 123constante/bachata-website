# Brief: "Name your page" step matches its mockup (flag organiserMatchPageName)
Brief-version: 2
Branch: claude/match-page-name
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 5 files, about 80 lines
Design: frozen mockup (owner "build this" 2026-12-11), case "name". The exact values are below. Build from these values, not from a description.

## Goal
With the flag ON, the onboarding step `name-page` looks like the mockup at 390x844. Flag OFF = today's screen exactly (same DOM, same CSS). Look only: no data, no save, no new state, no wording change.

## Inventory first (no change)
INVENTORY.md exists at the repo root. Read it, do NOT write or overwrite it. No field, state or option is added: end the PR body with the coverage count "0 new fields, 0 new states, 0 GAP".

## Context (all paths under src/modules/organiser/p3/onboarding/)
1. ObShell.tsx already sets data-rm="on" for the review screen (flag organiserReviewMatch). Also set data-rm="on" when flags.organiserMatchPageName is true and screen === 'name-page'. The two flags stay independent. The existing data-rm rules in onboarding.css then give the title, lead text, back chevron, foot and button their mockup values. Do not change any existing rule.
2. New rules in onboarding.css, inside the same @container ob (min-height: 701px) block as the data-rm rules, scoped to .p3-ob[data-rm="on"][data-screen="name-page"] only:
   - .p3-ob-inp: min-height 52px; padding 0 20px; border-radius 999px; border 1px solid var(--line-strong); font-size 17px.
   - .p3-ob-inp::placeholder: color #757575 (the mockup uses the browser's grey, not --mut).
   - the reason line under the box (.p3-ob-why): margin 0; font-size 14px; color var(--mut); text-align center; line-height normal.
3. Mockup order in the body: title "Name your page", lead "The name dancers see on the calendar.", the input, then the reason "Type a name to save." directly under the input. Today the reason sits in the foot above Save. In OnboardingFlow.tsx: with the flag ON and step === 'name-page', render the reason `<p className="p3-ob-why" id="p3-ob-why" data-testid="p3-ob-why">` right after the input (before the name error block) and do not render it in the foot. Keep the same condition as the foot uses (not for NAME_TOO_LONG, not while the foot shows errorLine). The button's aria-describedby keeps pointing at it. The foot then holds only the Save button (and errorLine when present).
4. Mockup Save button when disabled: background var(--card2), color var(--mut), 52px high, 17px/700 (the existing data-rm rule covers it; do not add a rule).

## Tests
New file __tests__/pageNameMatch.flag.test.tsx (mock @/lib/featureFlags as reviewMatch.flag.test.tsx does): flag off = no data-rm on name-page; flag on = data-rm on name-page and not on other screens. Render the flow on the name-page step the way pageName.matrix.test.tsx does: flag off = reason inside the foot; flag on = reason directly after the input and not in the foot, and exactly one element with id p3-ob-why. Run the new tests against the unchanged code first: they must fail there.

## What main lacks
- flag organiserMatchPageName (VITE_ENABLE_ORGANISER_MATCH_PAGE_NAME, default false) -- grep: organiserMatchPageName

## Files
- src/lib/featureFlags.ts (add the flag next to organiserReviewMatch)
- src/modules/organiser/p3/onboarding/ObShell.tsx
- src/modules/organiser/p3/onboarding/OnboardingFlow.tsx
- src/modules/organiser/p3/onboarding/onboarding.css
- src/modules/organiser/p3/onboarding/__tests__/pageNameMatch.flag.test.tsx (new)

## Do NOT touch
INVENTORY.md, EventCalendar.tsx, calendar/*, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not under Files.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:) filled; tests green; every CI job step that applies has been run and the per-job table is in the PR body; flag NOT enabled anywhere; last commit subject ends with the [worker-done ...] marker.
