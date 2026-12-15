# match-selling-fix-b: raffle pop-up, look fixes

Branch: `claude/match-selling-fix-b` from main. Model: Sonnet. One PR.
Size: 3 files, 200 lines
Flag: `organiserMatchSelling` (already on main, off). Fix ONLY inside the flag-on branch. Flag off = exactly as today.

## Why
A flag-on walk at 390x844 (Dell) of main found these differences from the frozen mockup. An independent Opus reviewer CONFIRMED items 1 and 2. Nothing else is in scope.

## Spec (verify every value against it, never against this description)
`git fetch origin brief/match-selling-raffle`, then `git show origin/brief/match-selling-raffle:docs/design/match-selling/raffle-SPEC.md` (read only from `div.scrim` / `div.sheet` down) and `raffle-mockup-js-SPEC.md`. Where this brief and the spec disagree, the spec wins; say so in the PR body.

## Inventory first
Before code, write `docs/briefs/match-selling-fix-b/INVENTORY.md`: each numbered item below, file:line, test, coverage count.

## Fix (file `src/modules/organiser/p3/events/raffle/RaffleSheet.tsx`)
1. The step labels (Open / Entries / Closed / Winner) are left-aligned in the walk; the spec centres them. `MatchSteps` `<li>` (around line 139) has no `textAlign: 'center'`. Match the spec's label position exactly (spec: "Open" centred at about x=88).
2. Ink colour: `const INK = 'var(--fg, rgb(29, 10, 3))'` (around line 124) resolves to the page's `--fg` (near-black rgb(3,3,3)) in the real app. The spec colour is rgb(29, 10, 3) (#1d0a03) for the "Close the raffle" button, selected chips, step bars, the big number, "entered" and the title. Use the literal `rgb(29, 10, 3)` for these. Check the Sold pop-up (`v2/nightHub.css`) renders its button brown correctly and copy its approach if simpler.
3. INVESTIGATE ONLY (no data writes, no prod writes): in the walk the raffle pop-up showed "0 entered" although 3 raffle entries were seeded for the night. Read the count path (`raffleApi.ts`, `raffleModel.ts`, the RPC `organiser_raffle_nights_v1` it reads, and the way the flag-on sheet picks the night id / occurrence id vs series id). Say in the PR body whether the sheet can show 0 for a night that has entries (wrong id, wrong field, stale cache), with file:line. If it is a clear small code bug inside the flag-on branch, fix it and add a test; if it needs a database change, do NOT fix: describe it.

## Rules
Follow the repo CLAUDE.md (safe-edit for files over 2 KB, HTML entities in JSX, px sizes). Never `gh api`. No new screens, no new test pages. Extend `events/raffle/__tests__/raffleSelling.test.tsx` for items 1-2 (inline style values) and 3 if fixed. PUSH EARLY: one early checkpoint push, then the final push.

## Report
PR body from the template, "Verified on real data", and anything left out with why. Say a flag-on Dell walk is still needed after merge.
