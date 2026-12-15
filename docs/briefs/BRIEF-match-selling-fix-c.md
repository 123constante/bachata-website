# match-selling-fix-c: night price pop-up must show the matched sheet

Branch: `claude/match-selling-fix-c` from main. Model: Sonnet. One PR.
Size: 4 files, 300 lines
Flag: `organiserMatchSelling` (already on main, off). Fix ONLY inside the flag-on branches. Flag off = exactly as today.

## Why
A flag-on walk at 390x844 (Dell) tapped the Tickets chip on a live night and got the OLD price sheet: grab handle, round grey X, orange "Publish change" with dark regular text, centred "All ticket settings" link. The spec sheet is different. An independent Opus reviewer confirmed the old sheet shows. Money screens: no price logic changes at all, look and routing only.

## Spec (verify every value against it, never against this description)
`git fetch origin brief/match-selling-price`, then `git show origin/brief/match-selling-price:docs/design/match-selling/tickets-date-SPEC.md` (read only from `div.scrim` / `div.sheet` down) and `price-mockup-js-SPEC.md`. Where this brief and the spec disagree, the spec wins; say so in the PR body.

## Inventory first
Before code, write `docs/briefs/match-selling-fix-c/INVENTORY.md`: the states of the Tickets chip tap (flag on: each ticket/night state) and which sheet each opens, with file:line, then the differences below, then a coverage count.

## Step 1: find out which state shows which sheet
Code on main: `v2/NightBody.tsx` ~line 315 `<Chip id="tickets" ... onOpen={() => (flags.organiserMatchSelling && !priceViaTickets ? setSheet('price') : onOpenTickets?.` and `v2/PriceSheet.tsx` ~line 240 `flags.organiserMatchSelling ? <NightPriceSheetEarly .../> : <NightPriceSheetInner .../>`, `NightPriceSheetEarly` ~line 79. Work out from code when the matched sheet (`NightPriceSheetEarly`) shows and when the old sheet shows (`priceViaTickets`, `early` null, ticket types, lifecycle, one-off vs weekly, sold counts). The walk was a normal live night with 2 ticket types and sales. If the matched sheet cannot be reached for a normal live night, that is a bug: fix the routing. If the old sheet is correct for some states per the spec (for example the "usual price" states), keep those and say which. Write the answer in the PR body.

## Step 2: make the matched sheet match the spec
Values from the spec (check each): no grab handle; orange "Close" text link top right (19px, w600, #b9481a) instead of the round grey X; title "Tickets" w700; date line bold ink short form, e.g. "Fri 18 Dec" (15px, w700); the main button "Publish change" background ink #1d0a03, white text w700; bottom link "Change the usual price" left-aligned, orange, w600 (not "All ticket settings", not centred black); inputs border 2px rgb(185, 173, 162) with w600 text; vertical spacing as in the spec. Never change what the buttons save.

## Rules
Follow the repo CLAUDE.md (safe-edit for files over 2 KB, HTML entities in JSX, px sizes). Never `gh api`. No new screens, no new test pages. Extend the existing price-sheet flag tests. PUSH EARLY: one early checkpoint push, then the final push.

## Report
PR body from the template, "Verified on real data", anything left out with why. Say a flag-on Dell walk is still needed after merge.
