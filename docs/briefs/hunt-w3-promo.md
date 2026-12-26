# Brief: fix(tickets): a discount code is judged on the whole basket, as checkout does (B35)
Brief-version: 2
Branch: claude/hunt-w3-promo
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 9 files, 350 lines
Design: existing picker. No visible change except the wrong refusal disappearing.

## Goal
A code that checkout would accept is accepted by the ticket picker.

## What main lacks
- The picker prices line by line -- grep: ticket_promo_basket_preview_v1 in src

## Database (already live on prod; do not write SQL)
- ticket_promo_basket_preview_v1(p_series, p_code, p_lines, p_occurrence_id), p_lines = [{"ticket_type": uuid, "quantity": n}].
- Reads ok, reason, line (1-based, only when one line is at fault), subtotal, discount, total, lines[]. Pence, before any booking fee.
- Checkout is unchanged.

## Files
- src/modules/tickets/pickerPromo.ts
- src/modules/tickets/ticketCheckoutApi.ts
- src/modules/tickets/TicketPickerB1.tsx
- src/modules/tickets/promo.ts (only if the reply shape needs it)
- src/integrations/supabase/types.ts (only the new signature)
- tests beside them

## What to build
1. One call for the basket instead of the loop over ticket_promo_preview_v2. Grep for every other caller of previewBasketPromo and ticket_promo_preview_v2 and keep their behaviour right.
2. Shown subtotal, discount and total come from the reply. Booking fee is added as today.
3. Refusal reasons keep today's wording; `line` names the line at fault as today.
4. Keep the debounce and the key that drops stale replies when basket, code or night changes.

## Tests (each red on unfixed code first)
- Mixed basket where one cheap line alone is below the minimum: code accepted.
- A whole-basket refusal shows its reason. A stale reply is ignored.
- A failed call shows the existing failure state and keeps the typed code.

## Rules
- Never run `gh api`. Read files with git.
- Run your own tests, typecheck and the CI checks that fail most before the last push.
- Put a "Verified on real data" block with an honest "Not verified" in the PR body, from the repo PR template.
- Use HTML entities for punctuation in JSX.

## Six situations
- Signed out: preview works signed out, as today.
- No signal: typed code and basket stay; existing failure message.
- Reload or Back: as today; nothing new stored.
- Second save: preview saves nothing.
- Account type: same for every account type.
- Off or not loaded: tickets off means the picker is not shown, as today.
