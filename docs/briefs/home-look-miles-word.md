# Brief: no-stamp feed rows say "5.2 miles", not "~5.2 mi"

Size: 2 files, ~15 lines
Repo: Website. Branch: feat/home-look-miles-word. Flag: existing `homeFeedLook` / `homeFestivalRows` (live). Model: sonnet. Look-only, no data, no migrations.

Owner decision (2026-12-04, phone screenshot of a row with no Updated stamp, "Sensual Vibes": ring around "~5.2" with "mi" under it): "I want it to say 5.2 miles not ~5.2".

Design reference: mockup https://claude.ai/artifact/9ubUVpZ1qwgHhESvE2d8LP option 2 (word "miles" under the number, no tilde); owner text answer, no new mockup. DESIGN-REGISTRY: home feed row.

## Change (src/modules/home-map/cards/cards.tsx, `LookDistance`, ~line 404-416)
- Number text: NO "~" prefix. `num = mi < 10 ? mi.toFixed(1) : String(Math.round(mi))`. Do not change `formatNearMiles` or `DistanceChip`.
- Unit text under the number: `miles` (was `mi`). Class `hm-look-mi` stays. If the value rounds to 1, do not add plural logic: always the word `miles` (same as the stamp miles view).
- `aria-label` stays `${num} miles away`.
- KEEP the ping ring (`hm-look-ping`) and everything in homeMap.css as is. Do NOT touch `StampColumn` (the Updated-stamp column and its miles view stay exactly as shipped in #2856).

## Step 0
Grep src for `hm-look-mi`, `look-distance`, `LookDistance` and every test that asserts `'mi'` or a `~` in those rows; list them in the PR body.

## Tests (src/modules/home-map/__tests__/lookDistance.test.tsx)
Update: `.hm-look-mi` text is `miles`; number text has no `~` for flags.nearMe on and off; value 12.4 shows `12`; ring still present; aria-label unchanged. Run the new assertions against the unfixed code first (they must fail).

## Done when
vitest home-map passes, `tsc --noEmit` 0, `npm run lint` green. PR body: "Verified on real data" block with honest "Not verified" (lead walks it at 390x844 on the Dell). Do not add files other than the 2 above.
