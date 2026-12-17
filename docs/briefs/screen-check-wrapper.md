Screen check: a label held in an inner span must compare as the styled box that wraps it

Brief-version: 1
Branch: claude/screen-check-wrapper
Size: 4 files, ~100 lines
Model: sonnet (small script change with tests)
Inventory first: write INVENTORY.md (local, not committed) listing each item below; report coverage in the PR body.

## Why
The mockup puts a label directly in the styled box. The app often puts it in an inner span. Since PR #3473 compares own text, the spec box pairs with the small span (spec 354x54, built 40x21) and the outer button is flagged as extra. Nobody can see this on screen. Affected: Crop-photo, Offline, Photo-not-saved, Photo-compulsory, Ticket-option-3, Ticket-option-3-close, Home-error. See docs/review/3473-r1.md on branch claude/review-3473-r1 (nit 1) and docs/handover/screen-check-owntext.md.

Start from origin/main (it must contain PR #3473).

## What main lacks
- changes: matchElements has no stand-in for a wrapper with no own text -- grep: standIn

## What to build (tests first, run them against the unfixed code)
1. scripts/lib/screenCheckCompare.mjs `matchElements`: a built element with no own text and exactly ONE text-bearing descendant may stand for that text (call it standIn): box, background and margin from the wrapper; text, fontSize, lineHeight, fontWeight and color from the descendant. Use it only when its box is closer to the spec box than the descendant's own box, so a mockup that really has box + span still pairs as before. A used standIn consumes both wrapper and descendant (neither is reported as extra).
2. No false green: a wrapper with two or more text-bearing descendants never stands in; a wrong font, colour or box still reports a difference. `collect()` in scripts/screen-check.mjs already records `ancestors`; change it only if the wrapper is not collected.
3. tests/screenCheckCompare.test.ts: button > span matches a button spec; div > span spec still matches div > span; two-span wrapper does not stand in; wrong colour on the inner span and wrong wrapper height each report a difference; a > svg + span matches a tab spec.
4. docs/screen-check.md: one line describing the rule.

## Rules
- No change under src/. No new dependency. Never add an exception to hide a difference. Only the files below; if another file is needed, name it in the PR body and stop on that item.
- Push after each item (early pushes carry [skip preview]).

## Files
1. scripts/lib/screenCheckCompare.mjs
2. tests/screenCheckCompare.test.ts
3. docs/screen-check.md
4. scripts/screen-check.mjs (only if item 2 needs it)

## Checks
The comparer unit tests, `node scripts/screen-check.mjs --self-test`, npm run typecheck. Then run all of scripts/screen-check.tickets.cases.mjs and scripts/screen-check.cases.mjs before and after (docs/screen-check.md), never cut a run short (run it in the background, no timeout wrapper), and put both difference lists in docs/handover/screen-check-wrapper.md with "Verified on real data" and "Phone QA". For each difference left, say in one line whether it is a real visible difference.
