# Brief: home feed card, 4-row stamp column with tap-to-swap distance

Size: 4 files, 250 lines
Repo: Website. Branch: feat/home-stamp-column. Flag: existing `homeFestivalRows` (already live; this replaces the one-line stamp for flag-on rows only). Model: sonnet. Max 4 files, ~250 lines. Look-only. No migrations.

Owner decisions (2026-12-04, mockup https://claude.ai/artifact/4EqD5696ugBBB4CUvffSvp, "layout C" with critic fixes):
- Right column of a feed row is FOUR rows, right-aligned, exactly as tall as the 68px flyer (`.hm-look-thumb`), 44px wide: (1) green dot + UPDATED/ADDED label, (2) relative value e.g. "4d 15h", (3) "ago", (4) distance e.g. "0.8 mi".
- Tapping the column swaps EVERY card between that view and a distance view (big number + "mi away"). The choice is remembered on the phone (localStorage, try/catch). Tiny swap arrow (U+21C5) bottom-left of the column.
- Title keeps its 2-line clamp and takes the freed width. The Party/Class time line wraps (it already flex-wraps) and must never run under the column.

## Step 0: INVENTORY.md first (before any code)
Write INVENTORY.md in the PR (docs/briefs/home-stamp-column-INVENTORY.md): every state the right column can be in (flag on/off, stamp true/false, mi null/number, cancelled, "just now", relativeShort null, nearMe on/off, dist mode on/off), each with the current file:line in cards.tsx / homeMap.css, the field it reads (admin source: none, all from MapEvent), the new behaviour, and any GAP. End with a coverage count "N states, N covered by a test".

## Exact CSS (from the mockup; explicit px, NOT rem: phones render rem ~16% small)
- Column `.hm-stamp-col`: `position:relative; flex:0 0 44px; width:44px; height:68px; display:flex; flex-direction:column; justify-content:space-between; align-items:flex-end; text-align:right; line-height:1; padding:0; background:none; border:0; color:inherit; font:inherit; cursor:pointer`.
- Label row: `display:flex; align-items:center; gap:3px; font-size:8px; font-weight:800; letter-spacing:.08em; text-transform:uppercase; color:#3fb97f`; dot `5px x 5px`, `border-radius:50%`, background `#3fb97f`.
- Value row ("4d 15h"): `font-size:9px; font-weight:700; color:#3fb97f; font-variant-numeric:tabular-nums; white-space:nowrap`.
- "ago" and distance rows: `font-size:9px; color:hsl(var(--hm-look-dim)); font-variant-numeric:tabular-nums; white-space:nowrap`.
- Distance view: container fills the column, `display:flex; flex-direction:column; align-items:flex-end; justify-content:center; gap:2px`; number `font-size:18px; font-weight:800; line-height:1; font-variant-numeric:tabular-nums; color:#e6dcec`; "mi away" `font-size:9px; color:hsl(var(--hm-look-dim))`.
- Arrow: `.hm-stamp-col::after{content:"\21C5"; position:absolute; left:0; bottom:0; font-size:9px; line-height:1; opacity:.7; color:hsl(var(--hm-look-dim))}`.

## Code (src/modules/home-map/cards/cards.tsx, `LookRow`, ~line 420-475)
- The column is a real `<button type="button">` that is a SIBLING after the row's `<a>` (inside the row `div`), NOT inside the `<a>` (button in anchor is invalid and would open the event). `aria-label` says what it shows and that a tap swaps ("Showing when updated. Tap to show distance"), `aria-pressed` = distance mode. Tap area is the whole 44x68.
- Render the sibling button only when flag on AND `stamp` AND not cancelled AND `mi != null`. If `mi == null`: same 4-row geometry as a non-button `div`, 3 rows (no distance, no arrow). If `stamp` is false and `mi != null`: unchanged old behaviour (LookDistance inside the `<a>`). Flag off: byte-identical to today (`FreshnessClock` + `LookDistance`).
- Replace `OneLineStamp` with the column. Keep `data-testid="one-line-stamp"` on the Updated view, keep `data-testid="look-distance"` on the distance view.
- Preference store: new `src/lib/stampMode.ts`, `useSyncExternalStore`, key `home_stamp_distance` ("1" = distance), try/catch around storage (pattern of `src/lib/lastAuthEmail.ts`), export `toggleStampDistance`, `useStampDistance`, `resetStampModeForTest`. One shared store, so all memoised rows swap together.
- Distance text: `~` prefix when `flags.nearMe` like `LookDistance` does; `mi < 10 ? toFixed(1) : Math.round`.
- `relativeShort()` returns "just now" for fresh items: then row 3 ("ago") is an empty spacer so the column keeps 4 rows.
- CSS goes in `src/modules/home-map/homeMap.css` next to `.hm-look-mcol` (line ~503). Python/safe-edit for files over 2 KB (see CLAUDE.md).

## Tests (src/modules/home-map/__tests__/festivalRows.test.tsx, update + add)
Table-driven: updated view text rows; tap swaps to distance view and back; choice persisted (mock localStorage) and a throwing localStorage still works; tap does not call `onSelect` and does not navigate; `mi == null` renders 3 rows and no button; cancelled shows the pill and no column; stamp=false shows old distance; flag off unchanged. Fix the existing regex test (textContent changes).

## Done when
vitest for home-map passes, `tsc --noEmit` 0, `npm run lint` green, PR body has the "Verified on real data" block with an honest "Not verified" (phone walk at 390x844 is the lead's job).
