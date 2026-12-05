Branch: claude/build-nav-v3
Size: 3 files, ~190 lines
Brief-version: 2
Model: opus

# Build the two-row phone header behind flag navV3 (default OFF)

Owner said "build this" (2026-12-05). The locked mockup is `docs/design/nav-v3-mockup.html.md` (an HTML file with a .md name; the CSS between `<style>` and `</style>` is the whole spec). Copy its CSS values exactly, never reinterpret them. With the flag OFF the site must not change at all.

## What main lacks
- The phone header is one row (logo, search pill or icon, account, menu). It has no labelled button row. -- grep: navV3
- No flag for it. -- grep: VITE_ENABLE_NAV_V3

## The spec
1. `src/lib/featureFlags.ts`: add `navV3: import.meta.env.VITE_ENABLE_NAV_V3 === 'true'`, default OFF, one comment line.
2. `src/components/GlobalHeader.tsx` stays the one header. navV3 sits ON TOP of the navV2 branch (no fork): it only changes the PHONE layout (below `md`). Computer layout and flag OFF stay byte-identical. When navV3 is on, treat `v2` as on (the menu sheet, preload and search overlay behave as navV2 now).
3. New `src/components/NavV3Bar.tsx` (the phone two-row bar, rendered by GlobalHeader only when `flags.navV3`, `md:hidden`). Row 1: logo mark and "Bachata Calendar", centred, 48px high. Row 2: six buttons in this order, `justify-content:space-between`, row height 66px, padding `0 10px 6px`:
   - Search (line icon, 23px): opens the same search overlay the navV2 phone search button opens (`useSearch().openSearch`). Keep `data-testid="header-search-phone"`.
   - Tickets (emoji 1F39F FE0F): link to `/account/my-tickets`.
   - Map (emoji 1F5FA FE0F): link to the city map, built exactly as the existing city map links build it (route `/city/:slug/map`, slug from `useCity()`; reuse the existing path helper, grep `/map` in src; do not hand-write a second one).
   - Dancers (emoji 1F483): link to `/dancers`.
   - Profile (line icon): signed in = `ACCOUNT_HOME_PATH`; signed out = the same `signInHref` the current header builds (reuse the existing values in GlobalHeader; keep the signinHint behaviour, Account link to www on an event subdomain with the hint cookie). Keep `data-testid="header-account-link"` / `header-sign-in-link` on the respective links.
   - Menu (line icon): opens MenuSheet exactly as the current menu button does (reuse `menuButton` handler, preload on pointer enter / focus). Keep `data-testid="header-menu-button"`.
   Emoji are the three placeholder emoji of the mockup; write them as JSX unicode escapes or entities, never raw characters.
4. Exact CSS from the mockup (explicit px, the phone root font is ~13.5px): button `.btn.em` = 54px wide, 58px high, flex column, centred, gap 5px; label 11px / 700 / letter-spacing .01em / line-height 1 / colour foreground; icon box 24px (emoji font-size 24px, line-height 1); the three emoji bob (`@keyframes bob` 0% / 100% translateY(0), 35% translateY(-5px), 60% translateY(0); 1.1s ease-in-out infinite; delays 0, .18s, .36s for Tickets, Map, Dancers); Search / Profile / Menu icons are 23px line icons, stroke 2, round caps, muted colour, label muted, no bob. `@media (prefers-reduced-motion: reduce)` turns the bob off. Reuse the existing `chrome-bob-sm` class only if its keyframes match these values; otherwise add the keyframes in the component's own style block or the existing header CSS file.
5. Header height with navV3 on: 114px (row 1 48 + row 2 66). Everything that assumes the header is 60px must follow: `#app-header` height, the top padding of `GlobalLayout` / main content, sticky offsets, scroll-margin, the search overlay top, the breadcrumb bar. Find them with `grep -rn "60px\|pt-\[60\|top-\[60\|header-h"` in src and the layout CSS. Use ONE CSS variable (`--app-header-h`) set to 60px by default and 114px on phone when navV3 is on, and point each assumption at it. Flag OFF: the variable is 60px and every value resolves to what it is today.
6. The orange 2px gradient line under the header stays (mockup `.hdr::after`).
7. Rules: design-density applies; px font sizes only; HTML entities in JSX for punctuation; files over 2 KB go through the safe-edit / safe-write scripts. No migration, no RPC, no new table, no new dependency. Do not touch the calendar files named in CLAUDE.md "Density exclusions".

## Situations (each needs a test)
- Flag OFF: header renders exactly as today (existing GlobalHeader tests stay green, no NavV3Bar in the DOM).
- Flag ON, signed out, signed in, signinHint on an event subdomain, auth still resolving: Profile link goes to the right place each time and is never a false "Sign in".
- Flag ON on `md` and up: computer header unchanged.
- Search tap opens the overlay; Menu tap opens the sheet; Back closes them as today.
- Reduced motion: no bob (assert the media query exists in the CSS).
- Long city slug or no city slug: Map link still resolves (fallback = the default city path helper's output, never `undefined` in the href).
- Page content is not hidden under the taller header on a long page, on /event, on /account, and on a page with breadcrumbs.

## Files
- `src/lib/featureFlags.ts` (edit, 2 lines)
- `src/components/NavV3Bar.tsx` (new, ~110 lines)
- `src/components/GlobalHeader.tsx` (edit, ~25 lines: render NavV3Bar, v2 on when navV3, header height variable)
- Header-height assumptions: the minimum number of one-line edits to point at `--app-header-h` (list them in the PR body; if more than 2 extra files, STOP and write them at the top of the handover instead of widening scope).
- A test file `src/components/__tests__/navV3Bar.test.tsx` (~70 lines, table-driven over the situations above).

## Prototype checklist
- [ ] Row 1 logo and name centred, 48px
- [ ] Row 2 six buttons in order Search, Tickets, Map, Dancers, Profile, Menu; 54px wide, 24px icon, 11px label
- [ ] Three emoji bob, staggered; none under reduced motion
- [ ] Header 114px on phone; content never hidden under it
- [ ] Every button goes to its real destination (TAP TABLE)

Any tap that leaves the mockup (old page, today's screen) = not done. End the handover with a TAP TABLE: button | destination | mockup/OLD.

## Finish
Run `npm run test:unit` for the new test and existing header tests, `npm run lint`, `npm run pre-ship`. Push the branch, open ONE PR "feat(nav): two-row phone header, flag navV3 OFF". PR body: files changed, tap table, "Verified on real data" block with an honest "Not verified" (the 390x844 walk is done by the orchestrator on the Dell, flag on, not by you). Never merge.
