# Brief: event page, red "Stripe needs more from you" strip (flag organiserMatchEventPage)
Brief-version: 1
Branch: claude/ev-stripe-strip
Lane: normal, Sonnet. Repo 123constante/bachata-website. Base main. Open ONE PR.

Size: 4 files, 140 lines
Design: owner-frozen mockup case "Stripe stopped" in the night-timeline event page (ledger https://claude.ai/artifact/EpsTwuNy3LtjRZBqegw4WF). Exact values are in this brief.

Never run `gh api` (it hangs on a permission prompt here). Read this brief with `git fetch origin <branch> && git show FETCH_HEAD:<path>`.

## Inventory first
Before building, write docs/briefs/ev-stripe-strip/INVENTORY.md: one line per show/hide rule, state and button below, file:line cited, GAPs listed, ending with a coverage count.

## Goal
When a paid ticket is on sale but Stripe is no longer connected, the event page says so. Checkout already refuses such a sale (`ticket_checkout_reserve_v1` raises organiser_not_onboarded), so the words are true. No server change.

## What to build
All paths under src/modules/organiser/p3/.
1. New v2/StripeStrip.tsx. Reuse existing reads: `useP3Home` + `organiserOfSeries` (tickets/data) for the organiser and role, `canSetUpPayouts` + `stripeStateOf` (../tickets/ticketModel), `useStripe` and `useSeriesTypes` (tickets/data). Do not add a new query.
2. v2/EditorV2.tsx: render it directly BEFORE `<EventShell ... />` (it sits above the "My events" row). Only when `shell` is true.
3. Show it only when ALL are true: flags.organiserTicketing; the viewer can set up payouts (owner only; a manager sees nothing and runs no Stripe or ticket-type read); series lifecycle is live or paused; not on the "Every <day>" tab; not every night cancelled (`allNightsCancelled`, eventStatusModel); at least one ticket type with status on_sale and pricePence > 0; the Stripe read succeeded and state is not 'connected' (includes 'waiting': that is what Stripe switching charges off looks like). Loading or a failed read shows nothing.
4. Button "Open Stripe" goes to `P3_TICKET_PATHS.getPaid(org.id)` with `withReturnTo(..., `${P3_PATHS.events}/${seriesId}`)`.

## Exact look (px, not rem; CSS in v2/eventShell.css)
- Box: background #b3261e, colour #fff, border-radius 14px, padding 12px 14px, margin 0 0 12px, font-size 15px, line-height 1.35.
- Title, bold: `Stripe needs more from you`
- Text: `Paid tickets are off until you give Stripe what it asks for.` font-size 13px, margin 4px 0 10px.
- Button (a link): `Open Stripe`, width 100%, min-height 44px, border 0, border-radius 12px, background #fff, colour #b3261e, font-weight 800, 15px, text centred both ways.

## Tests
v2/__tests__/stripeStrip.test.tsx, table-driven: each rule in step 3 flipped once (shown / hidden), 'started' and 'waiting' both show, a manager triggers no Stripe read, the link target. Fix any existing EditorV2 test the new reads break.

## Do NOT touch
EventShell.tsx, the tickets screens, supabase/**, workflows, scripts/**, .env*, anything outside the files above (plus a test that breaks).

## Done when
`npx tsc --noEmit -p tsconfig.app.json` shows no error in the branch files. PR body keeps "## Verified on real data" (- Shapes surveyed: 7 Stripe accounts in prod, all connected, 0 stopped / - Checks run: / - NOT verified:) and gets "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:). Every CI step that applies is green, knip included. Last commit subject ends with `[worker-done <ticket>]`. Never merge, approve or apply.
