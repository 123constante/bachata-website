# Handover: match-selling-guests

Done: flag `organiserMatchSelling` (off); GuestSelling.tsx (switch, Names/Places/Prices tiles, 3 sub-pages); readPrices/setPrices in guestListApi.ts; NightHub passes series id + weekly; INVENTORY.md; vitest guestSelling.test.tsx (6 tests).
Left: PR NOT opened (task forbids `gh api`, `gh pr create` is blocked). Open it from branch `claude/match-selling-guests`; the body that passes both check scripts is below. 390x844 browser walk not done; tiles reuse `.nh-tile`, not pixel-matched to the spec.
tsc run on this branch: 0 errors in branch files.

## PR body
Guest list pop-up with Names / Places / Prices behind new flag `organiserMatchSelling` (off = exactly today). Flag on: share line, link box and Copy link removed.

Preview: see the Vercel check on this PR.

## Verified on real data
- Shapes surveyed: prod read-only SELECT: `organiser_guest_list_prices_set_v1(p_series_id uuid, p_patch jsonb)` exists; 792 series, 6 have guest_list_config (all objects with the price and description keys, prices stored as numbers or null).
- Checks run: vitest guest.test.tsx + new guestSelling.test.tsx (20 pass); tsc --noEmit 0 errors; check:mojibake clean; eslint on touched files 0 errors.
- NOT verified: real RPC writes (no writes made, read-only connector); the owner-only prices read on a real owner account.
## Phone QA
- Sizes checked: none (390x844 walk not done, no signed-in organiser session in this worker).
- Walked: nothing in a browser.
- Not verified: layout against the spec px values (tiles reuse the existing hub tile style, not pixel-matched); Places "Same every week" rules beyond the Prices note.
