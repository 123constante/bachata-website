# P284: sign-in code boxes cut off on a 390px phone

Size: 1 file, 3 lines

## Why
Owner screenshot 2026-12-01 (Samsung Chrome, ~390px): on the sign-in code step the 8th digit box is cut off at the right edge.
Component: `src/components/MagicLinkConfirmation.tsx`, plain (non-neon) layout, ~line 314. Slots are `w-9` (36px) from 360px up:
8x36 + 6 gaps x6 + separator (8px + 2x8 margin) + container gap 2x8 = ~364px, wider than a 390px phone minus page and card padding.

## Do (branch `claude/p284-code-boxes`)
1. In that file change the slot class `w-7 min-[360px]:w-9` to `w-7 min-[440px]:w-9` (narrow 28px slots until 440px wide; layout at 28px = ~300px total fits 360-440px).
2. Leave gaps, separator, neon layout (`.nauth-slot`) and all logic untouched.
3. If a test asserts the old class string, update it.

## Prove
- `npx vitest run` for tests that mention MagicLinkConfirmation green.
- Walk at 390x844 and 360x800 if you can render it; say honestly if not. All 8 boxes fully inside the viewport.

## Out of scope
Anything else. No new files.
