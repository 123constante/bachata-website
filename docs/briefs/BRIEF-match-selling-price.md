# match-selling-price: "Tickets" chip opens this date's price pop-up

Branch: `claude/match-selling-price` from main. Model: Sonnet. One PR.
Size: 5 files, 150 lines
Design: https://claude.ai/artifact/RCiJEsLajfcnwbQVVro6xJ (tap the "Tickets" button; exact CSS, sizes and text are in the spec files below)

## Inventory first
Before code, write `docs/briefs/match-selling-price/INVENTORY.md`: every state of the price pop-up (door, link, no Stripe, no tickets, tickets, early bird, one-off, weekly, view only) with file:line and what changes, then a coverage count.

## Spec
`git fetch origin brief/match-selling-price`, then `git show origin/brief/match-selling-price:docs/design/match-selling/<file>`:
`tickets-date-SPEC.md` (read only from `div.scrim` / `div.sheet` down) and `price-mockup-js-SPEC.md`.

## Switch
New flag `organiserMatchSelling`, off. Add exactly this line after `organiserReviewMatch` in `src/lib/featureFlags.ts` (other PRs add the identical line):
`  organiserMatchSelling: import.meta.env.VITE_ENABLE_ORGANISER_MATCH_SELLING === 'true',`
Flag off = exactly as today.

## Change (paths under `src/modules/organiser/p3/v2/`)
The price pop-up already exists (`PriceSheet.tsx`: `NightPriceSheet` + `PriceSheet`), opened by the "This night's price" link.
1. `NightBody.tsx`: flag on, the "Tickets" chip opens that pop-up (same `priceViaTickets` rule as the price link).
2. `PriceSheet.tsx`, flag on, tickets state matches the spec: title "Tickets", the date in bold, "This changes the price for this event only. Other events keep the usual price.", one field per ticket "Name (&pound;)", button "Publish change", link "Change the usual price" (opens the tickets page as today).
3. All other states keep today's behaviour and words. Nothing that works today is removed ("back to the usual price" stays when a night price is set).
4. The database refuses a night price on a ticket with an early bird (`early_bird_set`): that row must be disabled with a plain reason, never fail on save.
Untouched prices send no command. A typed price is never lost on an error.

## Rules
Follow the repo CLAUDE.md (safe-edit for files over 2 KB, HTML entities in JSX, px sizes). Never `gh api`. No real Stripe. No new screens, no new test pages.
One vitest file: flag on and off.

## Report
PR body from the template, with "Verified on real data", and anything left out with why.
