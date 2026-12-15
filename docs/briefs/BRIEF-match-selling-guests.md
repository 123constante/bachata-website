# match-selling-guests: guest list pop-up with Names / Places / Prices

Branch: `claude/match-selling-guests` from main. Model: Sonnet. One PR.
Size: 5 files, 400 lines
Design: https://claude.ai/artifact/RCiJEsLajfcnwbQVVro6xJ (tap the "Guests" square; exact CSS, sizes and text are in the spec files below)

## Inventory first
Before code, write `docs/briefs/match-selling-guests/INVENTORY.md`: every field, button and state on the pop-up and its three sub-pages with the read / RPC (file:line), roles (owner, manager, view only), GAPs, then a coverage count.

## Spec
`git fetch origin brief/match-selling-guests`, then `git show origin/brief/match-selling-guests:docs/design/match-selling/<file>`:
`guests-SPEC.md` (read only from `div.scrim` / `div.sheet` down) and `guests-mockup-js-SPEC.md`.

## Switch
New flag `organiserMatchSelling`, off. Add exactly this line after `organiserReviewMatch` in `src/lib/featureFlags.ts` (other PRs add the identical line):
`  organiserMatchSelling: import.meta.env.VITE_ENABLE_ORGANISER_MATCH_SELLING === 'true',`
Flag off = exactly as today.

## Change (paths under `src/modules/organiser/p3/`: `v2/GuestSheet.tsx`, `v2/NightHub.tsx` to pass the series id, `guestlist/guestListApi.ts`)
Flag on:
- Title "Guest list", switch "Guest list: On / Off", three tiles: Names (count), Places (max, or "Any"), Prices ("&pound;"), button "Done". Sub-pages have Back and "Done".
- Names: add field + "Add"; "Every week" tick box on weekly events (`addName(..., everyWeek)`); rows with "Remove"; "No names yet."
- Places: "Max places" (placeholder "No limit"), "List closes at" (time). Saved with `setNight` on Done; "Same every week" rules per spec.
- Prices (NEW): Party usual, Party guest list, Class + party usual, Class + party guest list, "Notes for guests". Read `event_series_p5.guest_list_config`; write `organiser_guest_list_prices_set_v1(p_series_id, p_patch)` with ONLY the changed keys (`regular_party_price`, `guest_list_party_price`, `regular_class_party_price`, `guest_list_class_party_price`, `description`; price 0-1000 with 2 decimals or null; note up to 500 characters). Owner only: others see the fields disabled with the reason. It applies to the whole series ("Same every week.").
- REMOVE the share line, link box and "Copy link" button (owner decision). Flag off keeps them.
Untouched fields send no command. A typed value is never lost on an error. More names than the read returns: keep today's "showing N of M" line.

## Rules
Follow the repo CLAUDE.md (safe-edit for files over 2 KB, HTML entities in JSX, px sizes). Never `gh api`. No new screens beyond the three sub-pages, no new test pages.
One vitest file: flag on/off, prices patch only changed keys, view only.

## Report
PR body from the template, with "Verified on real data", and anything left out with why.
