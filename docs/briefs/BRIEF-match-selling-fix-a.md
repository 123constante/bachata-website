# match-selling-fix-a: ended Tickets screen and Sold pop-up, look fixes

Branch: `claude/match-selling-fix-a` from main. Model: Sonnet. One PR.
Size: 5 files, 400 lines
Flag: `organiserMatchSelling` (already on main, off). Fix ONLY inside the flag-on branches. Flag off = exactly as today.

## Why
A flag-on walk at 390x844 (Dell) of main found these differences from the frozen mockups. An independent Opus reviewer CONFIRMED each. Nothing else is in scope. Do NOT add the Sold "Reminder to buyers" box (owner decision: it stays out).

## Spec (verify every value against it, never against this description)
`git fetch origin brief/match-selling-ended brief/match-selling-sold`, then:
- `git show origin/brief/match-selling-ended:docs/design/match-selling/sell-ended-SPEC.md`
- `git show origin/brief/match-selling-sold:docs/design/match-selling/sold-owner-SPEC.md` (read only from `div.scrim` / `div.sheet` down) and `sold-mockup-js-SPEC.md`.
Where this brief and the spec disagree, the spec wins; say so in the PR body.

## Inventory first
Before code, write `docs/briefs/match-selling-fix-a/INVENTORY.md`: each numbered difference below, the file:line you change, the test, then a coverage count.

## Differences to fix (paths under `src/modules/organiser/p3/`)
1. Ended Tickets screen (`tickets3/TicketList.tsx` `TicketListSellEnded`, `tickets3/ticketList.css` `.tix3-se-*`): the title, ticket names, "Ended" and "Finished" tags, "See who bought" and "&lsaquo; My events" must render BOLD (spec: w600/w700; the CSS already says 700 around lines 74-83, yet the walk shows regular). First find the real cause (the inherited font has no bold face; the Sold pop-up sets `"Inter Variable"` explicitly in `v2/nightHub.css` lines 34-35 and renders bold). Likely fix: `font-family: "Inter Variable", system-ui, sans-serif` on `.tix3-se-scroll`. Prove the cause in the PR body.
2. Ended screen side inset is doubled: cards start at x=32 in the walk, the spec has x=16. The page frame adds its own inset around `.tix3-se-scroll`'s 16px padding. Make the cards start at x=16 (spec `div.tk @ 16,...`, width 358). The "Make it live again" card on an ended event is also inset (x=32) while the rows above sit at x=16: align it to x=16.
3. The hint box text ("This event is over, so its tickets cannot be changed.") is w600 in the spec (`p.hint` font 15px/20.25px w600), regular in the walk. Same cause as item 1; confirm.
4. Sold pop-up buyer rows (`v2/nightHub.css` line ~35 `.sold-row { border: 0 }` and `v2/SoldSheet.tsx`): the mockup draws a 1px rule between rows and under the last one. Mockup source (`sold-mockup-js-SPEC.md`, `saleRow`): `min-height:52px; border-bottom:1px solid var(--line); font-weight:600`, count text colour `var(--mute)`. `--line` = rgb(232, 226, 220), `--mute` = rgb(107, 95, 87). Match it.
5. Sold search box placeholder ("Find a buyer by name") must be rgb(107, 95, 87), not the browser blue-grey: add a `::placeholder` rule scoped to the Sold pop-up input only.
6. Sold buyer list order is unstable between loads. Give it one stable sort (newest order first, then order id) in the existing model code; no change to what is shown.

## Rules
Follow the repo CLAUDE.md (safe-edit for files over 2 KB, HTML entities in JSX, px sizes). Never `gh api`. No new screens, no new test pages. Flag-on code only. No data or RPC changes.
Extend the existing tests (`tickets3/__tests__/sellEndedMatch.test.tsx`, the Sold tests) with checks for items 1-6 where jsdom can see them (class names, inline rules, sort order). PUSH EARLY: one early checkpoint push, then the final push.

## Report
PR body from the template, "Verified on real data", and anything left out with why. Say plainly that a flag-on walk on the Dell is still needed after merge.
