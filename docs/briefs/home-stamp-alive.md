# Brief: stamp column, level with the title + radar-ripple dot

Size: 3 files, 60 lines
Repo: Website. Branch: feat/home-stamp-alive. Flag: existing `homeFestivalRows` (live). Model: sonnet. Look-only, no migrations, no data.

Owner decisions (2026-12-04, mockup https://claude.ai/artifact/7E7JhknHMxa2xbmUL7tFW1, option 5 and "Top of text block"):
1. ALIGNMENT. Owner phone screenshot: "UPDATED" sits at a different height relative to the title on a 4-line card vs a 3-line card, because the text block (title, times, venue) is vertically CENTRED beside the flyer while the stamp column is pinned to the flyer top. Fix: on rows that render the stamp column (flag on, `.hm-stamp-col`), the text block starts at the top, so the title's first line is level with the column's first row (UPDATED) on every card. Column stays 44px wide, 68px tall, 4 rows, unchanged otherwise. Card rows use `align-items:flex-start` for these rows; the text block is NOT centred. Rows without the stamp column (flag off, cancelled, no stamp) keep today's look exactly.
2. ALIVE = "5 Radar ripple". The green dot (5px) gets two rings that spread out and fade, one after the other, 2.2s loop, second ring delayed 1.1s. Exact CSS from the mockup:
   `.hm-stamp-dot{position:relative}` `.hm-stamp-dot::before,.hm-stamp-dot::after{content:"";position:absolute;inset:0;border-radius:50%;border:1px solid #3fb97f;animation:hm-stamp-rp 2.2s ease-out infinite}` `.hm-stamp-dot::after{animation-delay:1.1s}` `@keyframes hm-stamp-rp{0%{transform:scale(1);opacity:.9}100%{transform:scale(4.5);opacity:0}}`
   `@media (prefers-reduced-motion:reduce){.hm-stamp-dot::before,.hm-stamp-dot::after{animation:none;display:none}}`
   The rings must not be clipped: check every ancestor of the dot (label row, column, row link) for `overflow:hidden` and fix only if the ring is cut off. Rings are decorative: `pointer-events:none`, no layout shift, no extra DOM.
   Also on the 3-row `div` variant (mi == null) since it shares the dot.

## Step 0: INVENTORY first (before any code)
Write docs/briefs/home-stamp-alive-INVENTORY.md: every row state that shows the column (button / div variant, cancelled, stamp false, flag off, 2-line title, 1-line title, 4-line vs 3-line text block, prefers-reduced-motion), the file:line in `src/modules/home-map/cards/cards.tsx` and `src/modules/home-map/homeMap.css` that sets its alignment, and the new behaviour. End with "N states, N covered".

## Code
- CSS in `src/modules/home-map/homeMap.css` next to `.hm-stamp-col` (class names exist already from #2848; read the file first and keep its names; the dot class may differ, use what is there). Python/safe-edit for files over 2 KB (CLAUDE.md).
- Rows without the column must be byte-identical in markup and CSS effect. Prefer a modifier class set by cards.tsx only when the column renders, so no other row changes.

## Tests (src/modules/home-map/__tests__/festivalRows.test.tsx)
Row with the column carries the modifier class; row without it (flag off, cancelled, stamp false) does not. A CSS-text test asserts the keyframes name, the 2.2s duration, the 1.1s delay and the reduced-motion block exist in homeMap.css.

## Done when
vitest for home-map passes, `tsc --noEmit` 0, `npm run lint` green. PR body has a "Verified on real data" block with an honest "Not verified" (the phone walk is the lead's job).
