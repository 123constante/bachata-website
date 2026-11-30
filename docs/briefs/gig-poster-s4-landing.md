Branch: claude/gig-poster-s4-landing
Size: 4 files, 200 lines
Brief-version: 2
Model: sonnet
Lane: normal

# WEBSITE: Gig Poster part 1, slice S4 -- one place decides where a buyer lands after paying + phone e2e

Owner decision (2026-11-30): ONE place in code decides the post-pay landing, plus a phone-size (390x844) e2e that pays-then-lands. Read this brief with
`git fetch origin brief/gig-poster-s4-landing && git show FETCH_HEAD:docs/briefs/gig-poster-s4-landing.md`. NEVER run `gh api`.

## What main lacks
- A single post-pay landing decision; today TicketThanksPage.tsx line ~50 builds the path inline -- grep: postpayLandingPath
- A gated phone e2e that ends on /app/home?o= after Stripe returns -- grep: postpay-landing.spec

## Files
- `src/lib/postpayLanding.ts` (new)
- `src/modules/tickets/TicketThanksPage.tsx`
- `tests/e2e/postpay-landing.spec.ts` (new)
- `src/lib/__tests__/postpayLanding.test.ts` (new)

## Build
1. `postpayLanding.ts`: `postpayLandingPath({ orderId, free }: { orderId: string; free: boolean }): string` returns EXACTLY what TicketThanksPage returns today (`BUYER_ONBOARDING_ENABLED && !POSTPAY_TICKETS_TAB_ENABLED ? '/app/home' : '/app/tickets'` + `?o=<id>` + `&free=1` when free). Behaviour unchanged; it only moves. Doc comment: the rest of the chain (LAYOUT_C_REDIRECTS tickets->home in shell/routes.ts, ScreenOrTeaser in DancerAppRoutes.tsx) and that any change to where buyers land goes here.
2. `TicketThanksPage.tsx`: the `<Navigate>` uses `postpayLandingPath`. Nothing else changes.
3. Unit test: table of flag combos x free on/off -> path.
4. `postpay-landing.spec.ts` (copy the setup of `tests/e2e/ticket-thanks-forward.spec.ts`: PHONE viewport, OrganiserFake, gate route, ticket_order_public_status_v1 paid, my_ticket_order_qr_v1 with ONE ticket {ticket_id, ticket_type_name, qr_token, checked_in:false, short_code}). Signed-in buyer opens `/tickets/thanks?o=<uuid>` and ends on the FINAL url the chain gives today (assert by `expect(page).toHaveURL(...)` for `/app/home?o=` when dancer area open, which is prod), no horizontal scroll, screenshot. The spec skips itself (test.skip with reason) unless `VITE_ENABLE_PUBLIC_TICKETING === 'true'`. Do NOT edit package.json or workflows; the planner adds it to the gate list.

## INVENTORY.md / coverage
Coverage: no screen changes; unit table covers every flag combo; e2e covers the one real path.

## Do not touch
EventCalendar.tsx, calendar/*, src/components/ui/dialog.tsx, package.json, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
`npm run typecheck` green; PR opened on the Branch above, body from the PR template, "Not verified: vitest/e2e run (planner runs them)".
