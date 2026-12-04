Branch: claude/community-djlook
Size: 4 files, ~350 lines
Brief-version: 1
Model: sonnet

# Restyle "Meet the Community" like the DJ page (flag communityPage, already ON in prod)

Owner said "build this" (2026-12-04). The mockup is `docs/design/community-djlook-mockup.html.md` (an HTML file with a .md name). Copy its CSS values exactly (sizes, colours, radii, motion); never reinterpret. Base: main (PR #2825 already merged: `src/modules/community-page/`). This is a LOOK change plus one data rule; the flag stays as is.

## Step 0: INVENTORY.md first (before any code)
Write `INVENTORY.md` in the PR branch root (delete it before the last commit, paste it into the PR body). List every field, state and option from: (a) the DJ-look mockup, (b) the current `src/modules/community-page/` files and `src/pages/DJs.tsx` (file:line), (c) `get_all_profiles_v1` and the organisers read (file:line), (d) the admin app only if a field is missing. Mark each row KEEP / CHANGE / NEW / GAP. End with a coverage count "N of N rows built". Do not draw or build before this exists.

## What changes (compare mockup to current page)
1. Ground: page uses `GlobalLayout gradientPalette="dj"` (ground #0A080B, as `src/pages/DJs.tsx`), `showSubheader={false}`. Strip, grid and button sit on that ground.
2. Header (replaces the kicker + gold h1 + two buttons): drawn CSS disco ball (84px, mockup `.ball`, `.ballwrap`, `.tw` sparkles, `@keyframes ball-shine / ball-tiles / tw / ball-bounce`), the bounce motion only (drop the spin/swing picker and `.string`), four faint orange doodles (`.hero .ic`, 34px, rgba(255,166,0,.2)), title "Meet the" white + "Community" orange #FFA600 (`h1.dj`: 40px/900), grey subtitle "Bachata dancers, DJs, teachers and organisers" (`.subt`, 14px, #A99C88), then ONE big orange button "Create your free profile" (`.btn-or`: 52px tall, 16px, bg #FFA600, text #150B00). Same destination as today's Create a Profile (`HOME_ANNOUNCE_HREF`). REMOVE the Book a Photoshoot button (owner decision) and the `MEDIA_BOOKING_HREF` use if nothing else needs it.
   If `GlobalLayout hero={{...}}` / `PageHero.tsx` cannot carry the drawn ball, render the mockup's own `.hero` block inside the page. Do NOT edit `PageHero.tsx` or `GlobalLayout.tsx` (shared by other pages).
3. Strip: colours gold -> orange. `--gold` becomes #FFA600; `.fc.t` border rgba(255,166,0,.55) and gradient rgba(255,166,0,.16 -> .04); `.fc h3` white; `.fbtn` = transparent bg, 1px solid rgba(255,166,0,.5), text #FFA600 (no filled gradient). Strip faces do NOT get the spinning ring (`.faces .ph::after {display:none}`). Layout, copy, 150px width, motion and nudge unchanged.
4. Grid cell: no card (no background, no border, no radius, no active glow). Round 68px photo with the moving amber ring (`.ph::after`: inset -4px, conic-gradient(#FFA600, transparent 28%, transparent 48%, #FFD58A 62%, transparent 80%, #FFA600), 3px mask, `rd-spin` 8s linear infinite, delays -1.2s / -2.5s / -3.7s by column) + soft glow `0 0 16px rgba(255,166,0,.22)`. Name 12px/600 white-cream, 2 lines max then clip. Role text 10px, letter-spacing .06em, uppercase, #FFA600. City NOT shown. Ring spins only inside `prefers-reduced-motion: no-preference`; under reduced motion the ring stays, still. Battery: pause ring animation for cells off screen (IntersectionObserver toggling a class `.is-visible`; cells default to running only when visible).
5. Role text rule: never print "Dancer". A person with only the dancer role shows no role line. DJ, Teacher, Organiser print, joined with " · " in order DJ, Teacher, Organiser (e.g. "DJ · Teacher").
6. ONE CELL PER PERSON (data rule, replaces "one cell per role row"). Real-data survey (prod 2026-12-04, get_all_profiles_v1): 423 rows, 253 profile_ids, 139 ids have more than one role (dancer+teacher share one profile_id), 5 photo groups have different ids but the same lower-cased name (DJ rows). Merge key, in order: (a) same `profile_id`; (b) same `photo_url` AND same lower-cased trimmed `display_name` (merge ONLY when both match; 13 photos are shared by DIFFERENT names, so never merge on photo alone, never on name alone: 20 names repeat across different people). Organisers come from the separate organisers read; merge into a person only by rule (b). Merged cell: name = the longest name, photo = first, href = the highest-priority role's link by current order (dancer, dj, teacher, organiser unchanged from today's `hrefForRole` use), `emitProfileView` fires with that role. Roles list = union. React key = merged group key, never duplicate.
7. Accessibility: cell `aria-label` = name + non-dancer roles only (no city, no "Dancer"). Keep focus-visible outline 2px #FFA600.
8. Keep: SEO (`useSeo(buildSeoForRoute('dancers', ...))` unchanged), loading skeleton, error + Retry, empty state, flag off = legacy page, `srcWidthFor` image widths, all existing situations in `docs/briefs/build-community-page.md`. Empty-state button uses the new orange button style.
9. Reduced motion: no ball motion, no sparkles, rings still. All CSS `@media (prefers-reduced-motion: no-preference)` as the mockup. Also move the two short transitions in `community.css` (lines ~40, 47) inside that guard (review nit N1).
10. Rules: px font sizes only (phone root 13.5px); HTML entities in JSX for punctuation; files over 2 KB through safe-edit / safe-write; no migration, no RPC change.

## Tests (table-driven, `src/modules/community-page/__tests__/`)
- merge rule: same id two roles -> one cell; same photo+same name different ids -> one cell; same photo different names -> two cells; same name different photo and id -> two cells; duplicate row -> one cell; photoless/inactive still dropped.
- role text: dancer-only no line; DJ; DJ+Teacher "DJ · Teacher"; never the word "Dancer"; aria-label has no city.
- header: one orange button, no photoshoot text, subtitle text present, title words; button href unchanged.
- keep every existing Community and Dancers test green.

## Files (max 4)
`src/modules/community-page/CommunityPage.tsx` (disco ball inline, no new component file), `community.css`, `communityModel.ts`, `__tests__/communityPage.test.tsx` (all tests in this one file).

## Finish
`npm run test:unit` (community + Dancers tests), `npm run lint`, `npm run pre-ship`. Push, open ONE PR "feat(community): DJ-page look for Meet the Community (flag communityPage already on)". PR body: tap table (Create your free profile; strip cards; person cells), "Verified on real data" with an honest "Not verified" (the 390x844 walk is done by the orchestrator on the Dell). Never merge.
