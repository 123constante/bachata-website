Branch: claude/hunt-fu2
Size: 6 files, 90 lines
Brief-version: 2

# WEBSITE: two follow-ups from the 2026-12-26 bug hunt reviews

1. **A paused series' share link keeps a stale night.** `BentoPage.tsx` sets `shareNight = null` for a paused series so a shared link does not pin a night, but `nightUrl(null)` in `bento/utils/eventActions.ts` leaves an existing `?occurrenceId=` on the address. A paused series' link must carry no `occurrenceId`. Check every caller of `nightUrl` and `shareEvent` first: a caller that passes no night because it is not known yet must keep the address it has.
2. **The basket promo preview has no time limit, and two refusals have no wording.** `previewBasketPromo` (`src/modules/tickets/pickerPromo.ts`) waits for ever on a hung request, so the buyer sits at "Checking the code". Give the call a time limit and return the existing `timeout` refusal (`promo.ts` already words it and treats it as retryable). Reuse the timeout helper pattern in `ticketCheckoutApi.ts` (Safari under 16 has no `AbortSignal.timeout`). `sold_out`, `not_on_sale` and `organiser_not_onboarded` have no entry in `PROMO_REASON_COPY`: read the live `ticket_promo_basket_preview_v1` definition (SELECT only) and add short British wording, with HTML-safe punctuation, only for the reasons it can really return. No layout or style change.

Write each test first and run it against the unfixed code.

## What main lacks
- added: preview time limit -- grep: abortSignal in src/modules/tickets/pickerPromo.ts

## Files
- `src/modules/event-page/bento/utils/eventActions.ts`
- `src/modules/event-page/bento/BentoPage.tsx` (only if the fix needs it)
- `src/modules/tickets/pickerPromo.ts`
- `src/modules/tickets/promo.ts`
- `src/modules/tickets/__tests__/pickerPromo.test.ts`
- a test for the share link (new or existing)

## Six situations
- Signed out: same behaviour; both screens are public.
- No signal: the code check ends with the existing "check your connection" line; the typed code stays.
- Reload or Back: unchanged.
- Second save: nothing is saved; a second Apply tap may run a new check.
- Account type: no difference.
- Off or not loaded: a share before the page has loaded keeps the current address.
