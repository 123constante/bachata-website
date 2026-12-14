# Handover: refunds-on-night (dt_df91a6fbe3f5, review fixes dt_7dd39e06a93e, fix 2 dt_a91c3c2e5ffe)

Branch `claude/refunds-on-night`. Brief: `docs/briefs/refunds-on-night.md` on `brief/refunds-on-night`.

## Done
The build in the brief, items 1-4, behind `organiserRefundOnNight` (off). See the PR body below.

## Not done / needs owner
- PR not opened from this worker: the dispatch forbids `gh api` and `gh pr` is refused in this sandbox. Open it from
  `claude/refunds-on-night` with the body below (it passes `check-pr-real-data-verified.mjs` and `check-pr-phone-qa.mjs`).
- Preview URL: no Vercel token here.
- Fix batch (`docs/briefs/refunds-on-night-fix.md`): done, items 1-4, inventory in `docs/handover/INVENTORY.md`.
- Fix 2 (`docs/briefs/refunds-on-night-fix2.md`): done. The known limit above (free guests hidden on a part-refunded
  date) is fixed by using the server's `free_orders_to_end`. Inventory appended to `docs/handover/INVENTORY.md`.
- Owner: please paste the PR body below into PR #3227 (this worker cannot call gh).
- Fix 2 code head: 3d71d7b (tsc run on 3d71d7b: 0 errors in branch files). Branch merges cleanly with main (merge-tree).
- Preview URL fix 2: needs owner (VERCEL_TOKEN is set but `api.vercel.com` is blocked by this session's network policy).
- PR checks for fix 2: not read from here (no gh); knip was the red job, `node scripts/check-knip.mjs` passes locally.

## PR body
refunds-on-night: the refund block on the event page's cancelled date (brief `docs/briefs/refunds-on-night.md` on `brief/refunds-on-night`), behind the new flag `organiserRefundOnNight` (`VITE_ENABLE_ORGANISER_REFUND_ON_NIGHT`, off by default; also needs `organiserTicketing` and `organiserCancelRefund`).

- `v2/NightBody.tsx`, cancelled branch only: draws `R4NightRefund look="night"` under `NightCancelled`, keyed by date id. The Sold tiles (`children`) are passed as the block's `fallback`, so they show exactly as before while loading, for a manager (`not_allowed`) and when there is no paid order, and under the error line with Try again.
- `r4/R4NightRefund.tsx`: new `look` and `fallback` props. The two existing callers pass neither and render the same DOM. Money path unchanged: same summary RPC, same `refundNight` / `refundOneOrder` calls with the same expected pence and order count, same changed / unsure / partial / failure handling (the shared `go()` was not touched; the sheet JSX was moved into a const used by both looks).
- `r4/r4NightRefundLook.css`: the ev-c values (px). `src/lib/featureFlags.ts`: the flag.
- `v2/__tests__/refundOnNight.test.tsx`: 20 cases (11 build + 8 review fixes + 1 fix 2).

Review fixes (brief `docs/briefs/refunds-on-night-fix.md`, no change to money behaviour):
1. One-off cancelled date: the block gets no fallback and `soldCount > 0 && children` stays under it as on main, so the one-off rows (name, date, music, organisers, end card) never vanish.
2. Weekly date with free sales too (`soldCount` > the listed orders' tickets; an unknown `tickets` counts as not greater): the Sold tiles stay under the block, drawn once, and the foot reads "All N paid orders show here." / "All 1 paid order shows here.". Otherwise unchanged.
3. Night look: a refunded row prints the ticket count only ("1 ticket"), no "£0". The shared model and the old pages are untouched.
4. Night look: after a good Refund all, the old line and red button stay hidden while the list is re-read (`head = !(said?.ok && (!b.allOn || q.isFetching))`).
Fix 2 (brief `docs/briefs/refunds-on-night-fix2.md`, no change to money behaviour):
1. Night look: "free guests too" is now the server's answer, `freeToo = free_orders_to_end > 0` (already parsed as `freeOrdersToEnd` in `door/refundData.ts`), not "sold > listed tickets". `soldCount` counts paid orders only while the list also holds refunded ones, so a date with a refunded order plus free guests used to hide the free guests. The `soldCount` prop is removed from `R4NightRefund` and from its call in `v2/NightBody.tsx`. The drawn state (weekly, every sale paid, no free order) is unchanged.
2. CI `knip`: `NIGHT_LOOK_COPY` is no longer exported (it was only used in its own file).
Inventory of the cancelled date: `docs/handover/INVENTORY.md` (17 rows: kept 12, changed 5, missing 0; admin repo is a GAP, out of scope here).

Left out: no new e2e spec in the gate list; the walk was a throwaway script.

Preview: needs owner (no Vercel token in this session; the push builds a preview, URL not read from here).

## Verified on real data
- Shapes surveyed: prod `ticket_orders` x `event_occurrence_p5` (counts only, read-only): 0 orders on cancelled dates today; on live dates paid, part-refunded, fully refunded and free (total 0) orders, up to 15 orders on one night, no multi-line orders. Test and walk fixtures use those shapes (multi-ticket, no first name, refunded, mixed nights).
- Fix 2: the new case (one refunded order plus one free order: tiles stay, foot says "paid") failed on the unfixed code and passes with the fix; the free-sales mocks now send `free_orders_to_end`; `vitest src/modules/organiser/p3` 398 files / 12773 tests pass; `node scripts/check-knip.mjs` PASS (565 = baseline); `tsc --noEmit -p .` 0 errors in the 3 touched files; `check:mojibake` clean. Not re-run for fix 2: full `test:unit`, `npm run lint`, a browser walk; prod has no cancelled date with orders to read, so `free_orders_to_end` > 0 is checked on mocks only.
- Review fixes: the 8 new cases were run against the unfixed code first (6 failed there, 2 guard cases passed), all 19 pass with the fix; `vitest src/modules/organiser/p3/r4 p3/v2 src/modules/event-page` 228 files / 4325 tests pass; `tsc --noEmit -p .` 0 errors in the 3 touched files; `check:mojibake` clean. Not re-run for the fixes: full `test:unit`, `npm run lint`, a browser walk.
- Checks run: build: vitest refundOnNight (11) + all r4 tests unchanged + evCancelMatch / nightBody.flag (2140 pass); full `test:unit` 39213 pass, 17 fail in 5 files under `tests/` (4 live-DB contract tests with no network here, integrityCouldNotRun environment), none touching this PR; tsc run on cb91417: 0 errors in branch files; `check:mojibake` clean; `npm run lint`: 31 of 36 links green, the 5 red ones (no-social-word, lint:architecture, rpc-typing, wallclock-brand, journey-grid) are red identically on main and name none of this PR's files.
- NOT verified: a real refund against Stripe (all refund endpoints mocked); no cancelled night with paid orders exists in prod to read; GitHub PR checks not read from this session.
## Phone QA
- Sizes checked: 390x844 (Playwright, dev server, flags on, refund endpoints mocked)
- Walked: owner on a cancelled weekly date: line 20px, "Refund all £48" 52px / 15px / #B3261E / radius 14, rows 56px+, Refund tap 44px+, foot "All 5 orders show here.", no horizontal scroll; confirm sheet "Refund 3 orders, £48?" with Close, Refund, Keep; Refund sends `{series, occurrence, expected_pence: 4800, expected_orders: 3}` once; green "3 orders refunded." with no line and no button after; manager (`not_allowed`): no block, Sold tiles as before.
- Not verified: a real phone; browser walk of fix 2 (refunded + free on a weekly date) - unit tests only; browser walk of the review fixes (one-off with paid order, weekly paid + free) - unit tests only; one-off event walk (covered by the same NightBody branch in unit tests only); dark mode not applicable (light-only screen).
