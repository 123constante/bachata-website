Screen check: compare each element's own text, the same way the mockup spec records it

Brief-version: 1
Branch: claude/screen-check-owntext
Size: 4 files, ~80 lines
Model: sonnet (small script change with tests)
Inventory first: write INVENTORY.md (local, not committed) listing each item below; report coverage in the PR body.

## Why
The spec extractor records only an element's OWN text (its direct text nodes, trimmed, joined with one space, first 120 characters). `collect()` in scripts/screen-check.mjs records `el.innerText`, so any element holding child elements with text can never match. Cases Ticket-option-3, Ticket-option-3-close and Several-tickets on main show 2 false differences each for this reason (span "Sat 19 Dec" missing; button.mini text).

Start from origin/main (it must contain PR #3467).

## What main lacks
- changes: collect() records innerText, not own text -- grep: innerText

## What to build (tests first, run them against the unfixed code)
1. scripts/screen-check.mjs `collect()`: text = own text nodes only, built exactly as above (inputs and textareas stay ''). `collect` runs through page.evaluate, so it must stay self-contained.
2. scripts/lib/screenCheckCompare.mjs `matchElements`: a built button or text line inside a paired element is today not counted as an extra, because the parent's whole text was compared. With own text that is no longer true: a built element with its own non-empty text that is not paired is an extra wherever it sits. Keep the exemption only for elements with empty own text. Update the comment above the function.
3. tests/screenCheckCompare.test.ts: a `<span><b>A</b>B<u>C</u></span>` shape matches its spec; a child line added inside a paired element is reported as an extra.
4. docs/screen-check.md: one line saying text is compared per element's own text.

## Rules
- Never weaken the comparer in any other way. No change under src/. No new dependency. Only the files below; if another file is needed, name it in the PR body and stop on that item.
- Push after each item (early pushes carry [skip preview]).

## Files
1. scripts/screen-check.mjs
2. scripts/lib/screenCheckCompare.mjs
3. tests/screenCheckCompare.test.ts
4. docs/screen-check.md

## Checks
The unit tests for the comparer, `node scripts/screen-check.mjs --self-test`, npm run typecheck. Then run all of scripts/screen-check.tickets.cases.mjs and scripts/screen-check.cases.mjs before and after (docs/screen-check.md) and put both difference lists in docs/handover/screen-check-owntext.md with "Verified on real data" and "Phone QA". A new difference in an existing case is a finding to report, not something to hide with an exception.
