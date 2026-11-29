# Brief: claim done step -> "Set up payouts" (ticket-link switch A, PR2 of 2)

Brief-version: 2
Branch: claude/claim-done-get-paid
Size: 3 files, 120 lines
Repo: bachata-website (base origin/main)
Switch: new flag `claimDoneGetPaid: import.meta.env.VITE_ENABLE_CLAIM_DONE_GET_PAID === 'true'` in src/lib/featureFlags.ts (default OFF). Only active when `organiserTicketing` is also on. OFF = done screen exactly as today.

## What main lacks
- ClaimLinkPage.tsx done step only offers "Open my page" (ORGANISER_HOME_PATH); nothing points a new owner at Get paid. -- src/modules/organiser/claim-link/ClaimLinkPage.tsx | grep: claim-open-page

## Why
Organisers who claim their page from the owner's WhatsApp message should land on Stripe set-up next, not on the generic organiser home. Owner approved mockup 2026-11-29.

## Files
1. `src/lib/featureFlags.ts` (add flag + one comment line in house style)
2. `src/modules/organiser/claim-link/ClaimLinkPage.tsx` (done step only, ~line 80-90)
3. one test (Vitest + Testing Library, repo style) under `src/modules/organiser/claim-link/__tests__/`

## Change (done step, flag ON and outcome.kind === 'success' with organiserId)
- Keep h1 "You're all set" and page name.
- Replace the body line with: heading `Sell your tickets here` (text-[16px] font-semibold) and line "Connect payments and people can buy their tickets right here." NO tap count / number here.
- Primary button (BTN): `Set up payouts` -> `<Link to={getPaidStartPath(organiserId)}>` from `@/modules/organiser/p3/tickets/paths` (`getPaidStartPath`, paths.ts:18). data-testid="claim-set-up-payouts".
- Secondary (GHOST): existing `Open my page` -> ORGANISER_HOME_PATH, keep data-testid="claim-open-page".
- organiserId: keep it from the redeem result (outcome.organiserId) in state. If missing, show today's screen.
- Flag OFF or organiserTicketing off: exactly today's markup.
- No other step changes. Do not touch src/modules/dancer-app (dancer-area isolation check).

## Done when
- Tests: flag off = only "Open my page"; flag on = "Set up payouts" links to `/account/p3/get-paid?o=<id>` and "Open my page" still present; missing organiserId = old screen.
- typecheck, lint, unit green; 390px wide layout has no horizontal scroll (buttons full width as BTN/GHOST already are).
- PR against main, title "feat(organiser): claim done step offers Set up payouts (switch off)".

## Step 0: inventory first (before any code)
Write `docs/briefs/claim-done-get-paid-INVENTORY.md` on your branch BEFORE building: every field, state and option this change touches in the admin app, the current Website and the public page (file:line cited), each state in the "Change"/"Card" section mapped to where it lives, and a GAP list for anything the brief assumes that the code does not have. End it with a coverage count (states listed / states built). Docs file; not counted in the size cap.
