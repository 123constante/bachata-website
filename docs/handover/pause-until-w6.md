# pause-until W6 handover: paused card width to mockup v5

Ticket dt_be050b489fe8. Branch `claude/pause-until-w6`. Inventory: `docs/handover/pause-until-w6-INVENTORY.md`.

## Done
- Cause: `.ev2 .grp { padding: 0 16px }` (`v2.css:181`) on the card's outer `div.grp`, inside the shell page that already has a 16px gutter (`eventShell.css:1`).
- Fix: one rule in `eventStatus.css`: `.evs-page .grp[data-testid='paused-card'] { padding: 0; }` (specificity 0,3,0 beats `.ev2 .grp` 0,2,0). Same pattern as the existing `every-end` fix.
- Result at 390 wide (shell on): section 358px at x=16 (inside its 1px border: 356px at x=17), buttons 324px at x=33, inner text 294px. Matches mockup v5 screen G.
- Flag OFF: the card never renders, so the rule matches nothing: byte-for-byte today.
- Other Every-tab cards keep their x and width: the rule matches only `data-testid='paused-card'`; `.grp` and EveryBody layout are untouched.
- Shell off (`organiserMatchEventPage` off): no `.evs-page`, rule does not apply, card unchanged (`.grp` is the only gutter there).
- Text, fonts, weights, colours: unchanged. `PausedCard.tsx` unchanged.
- Test: `pausedCard.test.tsx` new block pins the scoped rule and that the wrapper is still `grp`.

## Verified
- vitest: pausedCard, pauseUntilW5, r8Screens: 56/56 pass.
- tsc --noEmit -p . : 0 errors. npm run check:mojibake: clean.

## Not verified
- Browser walk at 390x844: not done (cloud worker, flag pauseUntil + paused prod event needs an organiser login). Pixel numbers above are arithmetic from the cited CSS, not measured.
- PR not opened by the worker: the ticket forbids `gh api`, and `gh pr` is refused here. Owner/orchestrator opens it from the branch.
- Vercel preview URL: not fetched (no gh/API access).

## Next
- Owner: phone check on the Dell at 390x844 with flag on: buttons 324px at x=33.
