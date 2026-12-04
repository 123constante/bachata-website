# Brief: stamp ripple 8x + wide miles view

Size: 3 files, 50 lines
Repo: Website. Branch: feat/home-stamp-wide-miles. Flag: existing `homeFestivalRows` (live). Model: sonnet. Look-only, no data, no migrations.

Owner decisions (2026-12-04, mockups https://claude.ai/artifact/PXFpJPWgnHYFeaA4saMSbW option A2 and https://claude.ai/artifact/9ubUVpZ1qwgHhESvE2d8LP option 2):
1. RIPPLE: change `@keyframes hm-stamp-rp` end transform from `scale(4.5)` to `scale(8)`. Nothing else about the ripple changes (2.2s, 1.1s delay, reduced-motion block stay). Check the rings are not clipped by any ancestor `overflow:hidden` at 8x (about 40px reach); fix only if cut off.
2. MILES VIEW (after a tap, `useStampDistance()` true): the column WIDENS from 44px to 70px for this view only; height stays 68px. Inside: number `font-size:28px; font-weight:800; line-height:1; font-variant-numeric:tabular-nums; color:#e6dcec; margin-top:12px`, right-aligned; under it the word `miles` (replaces "mi away") `font-size:11px; color:hsl(var(--hm-look-dim)); margin-top:3px`. Column stays right-aligned, `flex:0 0 70px`, swap arrow U+21C5 bottom-left unchanged. The Updated view stays 44px wide. Title block takes the remaining width and wraps earlier; the time line must still never run under the column. Keep `data-testid="look-distance"` on the distance view and `~` prefix when `flags.nearMe`. Distance text rule unchanged (`mi < 10 ? toFixed(1) : Math.round`).
3. Consequence: when the choice swaps, ALL cards change width together (one shared store), so the title wraps differ between views; that is intended.

## Step 0: INVENTORY first
docs/briefs/home-stamp-wide-miles-INVENTORY.md: every state of the column (button/div variant, mi null, cancelled, stamp false, flag off, dist mode on/off, reduced motion, nearMe tilde, number >= 10 like "12" or "125" which must not overflow 70px), the file:line that sets width/size, and the new behaviour. End "N states, N covered".

## Code
`src/modules/home-map/cards/cards.tsx` StampColumn + `src/modules/home-map/homeMap.css` (names exist from #2848/#2853; read them first). Add a modifier class (e.g. `hm-stamp-col--dist`) on the button only in distance mode; width/flex-basis 70px lives in CSS. Files over 2 KB: safe-edit.py (CLAUDE.md). The div variant (mi == null) never enters distance mode and stays 44px.

## Tests (src/modules/home-map/__tests__/festivalRows.test.tsx)
Distance mode: button has the modifier class and shows number + `miles`; Updated mode: no modifier class; div variant never has it; CSS-text test: `scale(8)` present, `scale(4.5)` gone, `70px` and `28px` present.

## Done when
vitest home-map passes, `tsc --noEmit` 0, lint green. PR body "Verified on real data" with honest "Not verified" (the 390x844 walk is the lead's job). Open the PR yourself if you can; if gh create is blocked say so in the handover.
