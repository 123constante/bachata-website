# BRIEF: /festivals cards as a small poster grid (behind a switch, off)

Repo: Website. Branch: claude/festival-cards-grid. One PR.
Size: 5 files, 400 lines max (src/pages/FestivalHub.tsx, src/lib/featureFlags.ts, one new component file, one helper + test files under tests/client/).
Owner approved mockup (click "build this" 2026-12-02): https://claude.ai/artifact/Dxz7NoLegdzssMG4pEMoBW (v2). The mockup CSS (the spec; colours map to site tokens: --acc = primary accent, --line = border, --mut = muted-foreground):
```
.grid{display:grid;gap:20px 18px;align-items:stretch;padding:20px}
.g{background:card;border:1px solid line;border-radius:12px;overflow:hidden;display:flex;flex-direction:column;min-width:0}
.gp{position:relative;aspect-ratio:3/4}  img,.ph{width:100%;height:100%;object-fit:cover}
.ph{display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#7c3aed,#d6336c);color:#fff;font:700 30px}
.ad{position:absolute;left:6px;top:6px;background:#fff;color:#1d1428;border-radius:6px;padding:3px 5px;text-align:center;font:600 8px/1;letter-spacing:.06em}  .ad b{display:block;font:700 13px/1.1}
.gc{position:absolute;left:6px;right:6px;bottom:6px;text-align:center;background:accent;color:#fff;font-size:9px;line-height:1.2;font-weight:700;padding:3px 4px;border-radius:8px}
.gb{padding:8px 8px 10px;display:flex;flex-direction:column;gap:3px;flex:1}  .gb h4{font-size:11px;line-height:1.25;overflow-wrap:break-word}  .gb p{font-size:10px;color:muted;margin-top:auto;padding-top:2px}
phone: grid-template-columns:repeat(3,1fr)
wide(>=768): repeat(auto-fill,150px);justify-content:start;gap:26px 22px;padding:26px; .ad{left:8px;top:8px;padding:4px 7px;font-size:10px} .ad b{16px} .gc{left:8px;right:8px;bottom:8px;font-size:11px;padding:4px 6px} .gb{padding:11px 12px 13px;gap:5px} h4 13px, p 12px
```
Owner words: phone version "looks very good"; cards must be small, with breathing space; full title must always fit; no music styles; countdown explicit.

## Step 0: INVENTORY.md first (before any build)
Write INVENTORY.md (in the PR, docs/) BEFORE building: every field, state and option the card can show, from the admin app (bachata-admin-11april festival fields), the current Website (FestivalHub.tsx, get_public_festivals_list_v1 columns: event_id, name, city, start_date, starts_at, poster_url) and the public event page, each cited file:line, with GAPs listed (fields the list does not carry: end date, price, styles are deliberately not shown). End it with a coverage count (fields found / shown / deliberately dropped). Then build.

## Change
New flag `festivalCardGrid` (VITE_ENABLE_FESTIVAL_CARD_GRID === 'true', DEFAULT OFF) in src/lib/featureFlags.ts. When ON, /festivals (src/pages/FestivalHub.tsx, grid at ~line 160) renders a poster grid instead of the current wide card. When OFF nothing changes (incl. festivalCardFlyer behaviour).

Card (new small component, e.g. src/pages/FestivalGridCard.tsx):
- Whole card is the tap target, navigates to `/event/${festival.id}` as today; keep `trackImpression(festival.id)` ref and the framer hover/tap as today if cheap, else drop hover scale.
- Poster 3:4 (aspect-ratio 3/4, object-cover). No poster or image error: purple-to-pink gradient tile with the festival's first letter.
- Date badge top-left on poster: white rounded box, day number big (13px phone / 16px wide) and month in caps (8px / 10px). Date from the same `festival.date || festival.start_time` as today, Europe/London. No date: show "--" over "TBA".
- Countdown pill on the poster bottom, full width minus 6px, centred, accent colour, white bold text: exact days, "65 days to go", "1 day to go" is shown as "Tomorrow", on the day "Today", started and not ended "On now" only if the data already has an end date, else "Today" for the start day; no date: "Date to be announced". One helper function in src/lib, unit-tested, uses london day rollover via src/lib/londonDate.ts (data-contract: do not hand-roll). Replaces the old `getCountdown` text for this layout only.
- Below poster: name (11px phone, 13px wide), NEVER cut: no line-clamp, no ellipsis, wraps with overflow-wrap:break-word. City under it, 10px phone / 12px wide, pushed to the card bottom (margin-top:auto) so a row of cards has level heights (grid align-items:stretch, card flex column). Missing city: "Location TBA".
- NO music-style chips, NO "Festival" tag, NO crew pills, no star.
- Going row (FestivalGoing) stays only when GOING_CHECKIN_ENABLED, rendered inside the card text area under the city, so it still works.
- Use explicit px font sizes (site shrinks rem on phones, see CLAUDE.md trap). Use Tailwind arbitrary values or inline style, not rem steps.

Grid:
- Phone (<768px): 3 equal columns, gap 20px rows / 18px columns, 20px padding around. At 390 wide a card is about 103px; at 360 about 93px.
- Wide (>=768px): `grid-template-columns: repeat(auto-fill,150px)`, justify-content:start (left aligned), gap 26px rows / 22px columns, 26px padding; slightly bigger badge/pill/text as in the mockup `.wd` rules.
- Cards: bg card, 1px border line, radius 12px, overflow hidden.
- Keep the page header, count label and the rest of FestivalHub unchanged.

## Situations (checklist)
Empty list (existing empty state stays), 1 festival (left-aligned, not stretched), many, past (not listed as today), no poster, broken poster URL (onError tile), no date, no city, very long name (60+ chars) wraps fully, 360px phone, countdown for today/tomorrow/7 days/200 days, festival id missing never crashes.

## Tests (must fail on unfixed code first)
- Helper: countdown text table (Today, Tomorrow, N days to go, TBA text) incl. London midnight rollover.
- Component: name not clamped (no line-clamp class), no style chips, tile fallback when poster null or on error, date badge TBA, whole card click navigates, Going row renders when enabled.
- Page: flag off renders the old card exactly as before (existing festivalHub*.test.tsx stay green); flag on renders the grid with 3-col phone classes.
- New test files under tests/client/ (dancer-area-isolation guard rejects src/pages/__tests__ additions).
- Run existing tests/client/festivalHub*.test.tsx, tests/regression/today/festivalHub.today.test.tsx.

## Rules
Flag OFF by default; do not set the Vercel env var. HTML entities in JSX, not raw unicode punctuation. Files over 2 KB via scripts/safe-edit.py / safe-write.py. Density rule: COMPACT layouts apply. Run the CI steps that apply (npm run test:unit for these files, lint, pre-ship). PR body from ~/.claude/docs/pr-body-template.md with a "Verified on real data" block (honest "Not verified": not walked in a browser at 390 unless you did; poster/date shapes come from get_public_festivals_list_v1). Do not merge. Size cap 5 files / 400 lines; if more is needed, stop and say so in the PR body.
