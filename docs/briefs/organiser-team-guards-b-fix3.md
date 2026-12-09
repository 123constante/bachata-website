Branch: claude/organiser-team-guards-b
Size: 5 files, 150 lines max

# Brief: organiser guards B FIX 3 (independent review of PR #2943 at f49614f67: FIX FIRST)
Brief-version: 1
Repo 123constante/bachata-website. Continue on the existing branch claude/organiser-team-guards-b (PR #2943). Model: opus. Same flag `organiserGuardsB`, default OFF; flag off = today exactly.

## Finding 1 (MEDIUM) src/modules/organiser/p3/v2/OrgSheet.tsx ~53
The own-page guard counts only pages you OWN. The database (migration 20261126013008) counts pages you own OR manage. Manager-only users get no protection; owner of p1 + manager of p2 is wrongly blocked from removing p1. Fix: protect any page of the user's (`myPages.some((p) => p.id === id)`). Add tests: manager-only, and owner+manager.

## Finding 2 (MEDIUM) src/modules/organiser/p3/tickets/__tests__/getPaidGuardsB.test.tsx ~33,39
"payouts true/undefined/null" and "flag off" tests only assert `tix-getpaid-go` is absent; with nudge V2 on the button is `tix-hub-go`, so they cannot fail. Also assert `tix-hub-go` absent. Run each changed test against the unfixed code first to prove it can fail.

## Finding 3 (LOW) GetPaid.tsx ~238, GetPaidV2.tsx ~125
In the payouts-off state the hub ticks every setup step next to "Finish setting up with Stripe". Mark the payouts step not done (or hide the steps).

## Finding 4 (LOW) src/modules/organiser/p3/r4/StripeStatusCard.tsx ~12
Home "more details" card still shows when Stripe set-up is switched off, leading to a screen with no button. Hide it when switched off, as the other card kinds do.

## Finding 5 (LOW) OrgSheet.tsx ~24-31,57
"Ask the team" does nothing and shows nothing if the phone has neither share nor clipboard. Show the text so it can be copied by hand.

## Finding 6 (LOW) src/modules/organiser/p3/v2/PeopleGroup.tsx
Whole file shows rewritten: line endings changed. Restore the original line endings (real change is ~8 lines).

## Do NOT touch
.github/**, .env*, migrations, other flags, files not named above (plus their tests). Source files over 2 KB: use scripts/safe-edit.py as the repo CLAUDE.md says.

## Done when
typecheck + lint + touched tests green; one push on the same branch; PR body updated with checks run and what was NOT verified; last commit subject ends with the [worker-done ...] marker from your prompt.
