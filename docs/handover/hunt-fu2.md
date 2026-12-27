# Handover: hunt-fu2 (PR #3767)

Done: both follow-ups in docs/briefs/hunt-fu2.md. Left: paste the PR text below into #3767 (`gh pr edit` is refused from cloud sessions and the dispatch forbids `gh api`).

tsc run on f590c9b: 0 errors in branch files.

## PR text

## Summary
- A paused series' share link (and add-to-calendar page link) now carries no `occurrenceId`. BentoPage passes `''` (name no night); `null`/not passed still keeps the address while the page is loading.
- The basket promo preview gives up after 10s and returns the existing `timeout` refusal. It reuses `timeoutSignal` from `ticketCheckoutApi.ts` (now exported), and is raced as well as aborted.
- Wording added for `sold_out`, `not_on_sale`, `organiser_not_onboarded`; all three can be returned by the live `ticket_promo_basket_preview_v1`.
- Left as is: the live function can also return `outside_sales_window` and the night refusals, which still get the generic line (not in the brief).

## Verified on real data
- Shapes surveyed: series by lifecycle status (paused 2, live 52, ended 70, draft 6, archived 692; no paused series has ticket types); live definitions of `ticket_promo_basket_preview_v1` and its sale and promo helpers (SELECT only).
- Checks run: new tests failed 5/5 before the fix; tickets, event-page and lib tests 4362 passed; full vitest 44732 passed, 17 failed in DB contract tests and integrityCouldNotRun (files not touched); tsc 0 errors; knip, dancer-area isolation and mojibake OK; 8 lint links fail on this branch and on main.
- NOT verified: the promo field in a browser (the picker was not reached from live events); the time limit on a real hung connection or Safari under 16.

## Phone QA
- Sizes checked: 390x844 (paused share and event pages), 320 (event pages, no sideways spill).
- Walked: a paused series opened with `?occurrenceId=`, then Share: the shared link had no `occurrenceId`, using prod reads with writes blocked.
- Not verified: the promo check and its new wording on a phone; a real device.
