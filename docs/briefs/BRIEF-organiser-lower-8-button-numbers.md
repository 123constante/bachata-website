# Organiser ticket wall fix 8: straight numbers on series tickets

Size: 2 files, 10 lines.

## Inventory first (before any code)
Branch `claude/organiser-lower-ticket-wall` (PR #3041, look-only, no switch). One leftover from the mockup comparison.
Write `INVENTORY.md` in the scratchpad (not committed): every `<button>` in the organiser lower section that shows serif digits, file:line. End with `coverage: covered N of M, GAP K`. A GAP you cannot close: STOP and say so.

## What main lacks
- extends: series ticket number style -- src/modules/profile/NightsCard.tsx

## Cause (proven in a browser)
A series ticket is a `<button>`. The browser resets `font-variant-numeric` to `normal` on buttons, so the section's `lining-nums` never reaches the date stub: "13" drops below the line and touches "DEC". Single tickets (`<a>`) are fine.

## Fix
In `src/modules/profile/NightsCard.tsx`, add `fontVariantNumeric: 'lining-nums'` to the shared `style` object used by both the `<button>` and the `<Link>` ticket (the one with `minHeight: 92`).

## Test
In `src/modules/profile/__tests__/NightsCard.matrix.test.tsx`: the series ticket button has inline `font-variant-numeric: lining-nums`. It must fail without the fix.

## Do not
Change anything else.
