Branch: claude/organiser-team-guards-b
Size: 4 files, 200 lines max

# Brief: organiser guards B FIX (review of PR #2943 failed, 2 findings)
Brief-version: 1
Repo 123constante/bachata-website. Continue on the existing branch claude/organiser-team-guards-b (PR #2943). Model: sonnet. Same flag `organiserGuardsB`, default OFF; flag off = today exactly. Read the first brief docs/briefs/organiser-team-guards-b.md for context.

## Finding 1 (P371 dead end)
The new `'more'` card (r4StripeCardModel.ts) button "Finish setting up" goes to P3_TICKET_PATHS.getPaid. GetPaid.tsx (line ~187 `canGo = owner && state !== 'connected'`, ~232 connected banner, ~242 Stripe button only when state !== 'connected') and GetPaidV2.tsx (~125,137; hubSteps('connected') ticks Done) hide the Stripe link for a connected account, so the organiser lands on "connected / Done" with no way into Stripe. Fix, flag on only: when the connected row has payouts_enabled === false (strictly), GetPaid and GetPaidV2 treat canGo as true and show the existing Stripe button (existing label/style, e.g. "Finish setting up with Stripe") instead of the plain connected banner; do not change stripeStateOf, selling on/off, or the Done tick for other cases. Owner roles only as today.

## Finding 2 (P383 duplicate tile)
OrgSheet.tsx ~68-71: the own page is listed in PeopleGroup (no Remove) AND a second full-width button "Mine · Your organiser page" is added. Mockup add-leave.cjs ("2 Tap to ask") has ONE tile: the own page's own tile in the grid, caption `Your organiser page` inside/under it, tapping it opens the box. Remove the extra button; make the existing tile carry the caption and open the box (data-testid org-own-ask stays on the Ask the team button).

## Tests
Add/adjust: GetPaid with payouts_enabled false + flag on shows the Stripe button; flag off or payouts true/undefined unchanged; OrgSheet shows exactly one tile for the own page (no duplicate "Mine" button), tap opens box.

## Do NOT touch
.github/**, .env*, migrations, other flags, files not named above (OrgSheet.tsx, GetPaid.tsx, GetPaidV2.tsx, tests).

## Done when
typecheck + lint + touched tests green; one push on the same branch; PR body updated with checks run and what was NOT verified; last commit subject ends with the [worker-done ...] marker from your prompt.
