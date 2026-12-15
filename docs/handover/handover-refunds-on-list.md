# Handover: refunds-on-list (dt_a9fe145e91d6)

Branch `claude/refunds-on-list`. Brief: `docs/briefs/refunds-on-list.md` on `brief/refunds-on-list`.

## Not done / needs owner
- PR not opened from this worker: the dispatch forbids `gh api` and `gh pr` is refused in this sandbox. Open it from
  `claude/refunds-on-list` with the body below (it passes `check-pr-real-data-verified.mjs` and `check-pr-phone-qa.mjs`).
- Preview URL / browser walk: no Vercel token and no prod-shaped login here (see Phone QA).

## PR body

## Summary
Refund button per cancelled date on the organiser tickets list (`tickets3/TicketList.tsx`, route
`events/:seriesId/tickets`), behind new flag `organiserRefundOnList` (`VITE_ENABLE_ORGANISER_REFUND_ON_LIST`, off),
active only with `organiserTicketing && organiserCancelRefund`. Owner click 2026-12-14 "Date by date".

- Under the ticket cards (also on an ended / cancelled event and with no tickets): one row per cancelled date from
  `cancelledNightsOf(dates, today)` with `ordersToRefund > 0`: date (`fullDate`), "This date is cancelled", red button
  "9 orders to refund, &pound;120" (`REFUND_COPY.line`).
- Same read (`fetchNightRefundSummary`) and same key (`refundKeys.night`) and `retry: 1` as `R4NightRefund`, so the
  opened block reuses the answer and a refund there (which re-reads) removes the row on the list.
- Manager (`not_allowed`), nothing to refund, or loading: nothing. Any read error: ONE line "Refunds didn't load." +
  "Try again" that retries the failed reads.
- Tap: same route, router state `tix3Refund`; shows `<R4NightRefund look="night" key={date id}>` with "&larr; Back" and the
  date as title. Back and phone Back both return to the list.
- Flag off: the list renders as today and no refund read is made (`refundNights` is `[]`, the slot is `undefined`).
- Money behaviour unchanged: no edit to `refundNight` / `refundOneOrder` / RPCs / `R4NightRefund`. No server change.

Files: `src/lib/featureFlags.ts`, `tickets3/TicketList.tsx`, `tickets3/TicketListRefunds.tsx` (new),
`tickets3/__tests__/ticketListRefunds.test.tsx` (new), `docs/handover/INVENTORY.md`.

## Left out and why
- Look values are inline px styles in the new component, not in `ticketList.css`, to stay within the brief's 5 files.
- Still capped at the nearest 3 cancelled dates in the 28-day lookback (`REFUND_MAX_NIGHTS`, model not touched). Prod
  has 1 series with 41 cancelled dates in the lookback: it shows at most 3 rows.
- When `organiserMatchStates` is on and the tickets read errors, the kit error screen wins over an open refund date
  (types are read once, so this needs a failed first read).
- Admin app file:lines not in the inventory: the admin repo is not reachable from this worker.

## Verified on real data
- Shapes surveyed: prod `stsdtacfauprzrdebmzg`, read-only counts: 166 cancelled dates, 56 in the 28-day lookback (15 of
  them past), 0 cancelled dates with an open paid order today, 0 with refunded orders, max 41 cancelled dates in the
  lookback on one series (1 series over the 3-date cap); order statuses in prod: expired, paid, refunded.
- Checks run: vitest `src/modules/organiser` + `src/lib` (668 files, 20342 passed); new `ticketListRefunds.test.tsx`
  (flag off no read, needs organiserCancelRefund, two dates own counts, past date in lookback, older not read, manager /
  nothing left none, no tickets + ended, one error line + retry, open one date only, Back, phone Back, refund all drops
  the row); r4 + tickets3 + refundOnNight suites unchanged and green; `tsc -p tsconfig.app.json --noEmit` 0 errors;
  eslint on touched files 0 errors; `npm run lint` chain: 5 links red, none naming a touched file (no-social-word,
  architecture [ticketEditor.test.tsx:93, untouched], rpc-typing, wallclock-brand, journey-grid [organiser-legacy-redirects]).
- NOT verified: a real cancelled date with paid orders (prod has none today); the refund money path end to end (not
  changed); full `vitest run` of the whole repo (timed out at 10 min here); `npm run pre-ship`.

## Phone QA
- Sizes checked: 390x844 not walked in a browser; sizes are px from the frozen mockup (row 56px, button 52px / radius 16px).
- Walked: jsdom only: list, open date, Back, phone Back, refund all, list without that date.
- Not verified: a real phone or Playwright walk at 390x844 with prod-shaped data (no preview URL or organiser login here).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiAEFmGfCUNM2wSM2ME
