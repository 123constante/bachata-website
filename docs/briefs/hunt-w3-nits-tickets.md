# Brief: fix(tickets, raffle): review follow-ups on promo codes and the door
Brief-version: 2
Branch: claude/hunt-w3-nits-tickets
Lane: careful, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 10 files, 300 lines
Design: existing screens. No new look, no new control; only words and states that already exist elsewhere in the app.

## Goal
Close the review follow-ups below, so no screen says something wrong, hangs, or drops what was typed.

## What main lacks
- These follow-ups were noted in reviews and not fixed -- grep: the file and name given on each line

## Database (already live on prod; do not write SQL)
- No database change. A fix that needs one is listed in the PR body, not built.

## Files
src/modules/tickets/pickerPromo.ts
src/modules/tickets/promo.ts
src/modules/tickets/ticketCheckoutModel.ts
src/modules/tickets/ticketBars.ts
src/modules/event-page/bento/modals/RaffleEntryDialog.tsx
src/pages/RaffleDoor.tsx
tests beside them

## What to build
Line numbers are from older heads. Check each item in current main first; if already fixed, say so and skip it. If a fix needs a new control, a changed layout, or a money or stored-data choice, do not build it: list it in the PR body.
1. src/modules/tickets/pickerPromo.ts: the basket preview call has no time limit. Time out into the existing failure state (`timeout`), typed code kept.
2. src/modules/tickets/promo.ts: no wording for outside_sales_window, night_ended, night_cancelled, sold_out, organiser_not_onboarded, not_on_sale. Say what happened; do not tell the person to remove the code when the code is not the problem. night_ended wording must also be true for a festival day ticket.
3. ticketCheckoutModel.ts (~401) and ticketBars.ts (~27): "this night" wording left where the ticket may not be a single night.
4. src/modules/event-page/bento/modals/RaffleEntryDialog.tsx (~57): "Try again in a few minutes" becomes "Try again later" (limit is 20 per hour per IP).
5. src/pages/RaffleDoor.tsx: check() has no sequence guard, and an account change during Admit can leave Admit offered. Ignore stale replies and re-check when a superseded admit settles.

## Tests (each red on unfixed code first)
- One test for each behaviour fixed. Wording-only changes need the existing tests updated, no new file.

## Rules
- Never run `gh api`. Read files with git.
- Run your own tests, typecheck and the CI checks that fail most before the last push.
- Put a "Verified on real data" block with an honest "Not verified" in the PR body, from the repo PR template.
- Use HTML entities for punctuation in JSX.

## Six situations
- Signed out: same access rules as today on every screen touched.
- No signal: typed input stays; a read that times out shows the existing failure state.
- Reload or Back: Back guards must not lose typed input.
- Second save: a double tap or repeat sends one command.
- Account type: unchanged for every account type.
- Off or not loaded: a control whose data is not loaded is disabled or shows the existing loading state.
