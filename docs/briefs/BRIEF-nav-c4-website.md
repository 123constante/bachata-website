# BRIEF: phone nav C4, Raffles + Community replace Tickets + Map (Website)

Size: 3 files, 250 lines
Brief-version: 2
Lane: normal (screen change, no saves, no money). Branch: claude/nav-c4-website. Owner said "build this" 2026-12-06 for mockup C4. Flag stays OFF: it is the existing `navV3` switch; do NOT change its default or turn it on anywhere.

## What main lacks
- extends: No Raffles button and no Community (WhatsApp) button in the phone bar; Tickets and Map still sit there. -- src/components/NavV3Bar.tsx
- extends: Search and Menu are in the bottom row, not the top corners; the logo row is 48px, not 44px. -- src/components/NavV3Bar.tsx
- extends: Profile uses a grey line icon, not the sunglasses emoji; buttons are fixed 54px, not four equal columns. -- src/components/NavV3Bar.tsx

## Files
- `src/components/NavV3Bar.tsx`
- `src/components/__tests__/navV3Bar.test.tsx`
- `src/components/GlobalHeader.tsx` (only if props change)

## Goal
Change the phone header bar `src/components/NavV3Bar.tsx` (mounted only when `flags.navV3`, `md:hidden`) to the owner-approved mockup C4. Mockup file (read it, copy values as is): `docs/design/nav-c4-mockup.html.md` (section "version C4"; the CSS block at the top of that file is the source of the exact values below).

## Step 0: INVENTORY.md first
BEFORE building, write `INVENTORY.md` (in the PR, root of `docs/briefs/` is fine) listing every field, state and option of the current bar: each button, its href/handler/aria-label/testid, each Profile state (account, account external, signin, pending), the admin app has no equivalent screen (say so), the public page header offset consumers of `--app-header-h` (grep, file:line cited), and any GAP. End it with a coverage count (items listed / items covered by a test).

## Build (files: `src/components/NavV3Bar.tsx`, `src/components/__tests__/navV3Bar.test.tsx`, plus `src/components/GlobalHeader.tsx` only if the props change)
Read the current NavV3Bar.tsx and its test first (git fetch; read from origin/main, never run `gh api`; use `git fetch` + `git show`).

TOP ROW (logo row), height 44px (was 48), `display:flex; align-items:center; justify-content:space-between; padding:0 6px`:
- LEFT: Search button, 44x44 tap box (`display:grid;place-items:center`), icon only, lucide `Search`, svg 23x23, stroke-width 2, round caps. Keeps `onClick={openSearch}`, `aria-label="Search events, venues, people"`, `data-testid="header-search-phone"`. Real `<button type="button">`.
- CENTRE: logo link exactly as today (`aria-label="Bachata Calendar home"`, 20px high image).
- RIGHT: Menu button, 44x44, icon only, lucide `Menu`, same svg rules. Keeps `onMenu`, `onPointerEnter/onFocus={onMenuPreload}`, `aria-label="Open menu"`, `aria-haspopup="dialog"`, `aria-expanded={menuOpen}`, `data-testid="header-menu-button"`.
- extends: Search and Menu icon colour: CREAM `#f3ead2` (NOT the grey `muted-foreground`). Use the same cream the labels use today (`hsl(var(--foreground))` if it resolves to #f3ead2 on the dark theme, else the literal `#f3ead2`; check and say which).

BOTTOM ROW `<nav aria-label="Main">`: height 66px, `display:flex;align-items:center;padding:0 12px 6px;gap:0`. FOUR equal columns: each button `flex:1 1 0; width:auto; min-width:0; height:58px` (about 85x58 on 390px), otherwise the existing `.nv3-btn` rules (column, gap 5px, label 11px bold, emoji 24px, bob animation with delays). Order, left to right:
1. Raffles: emoji gift `\u{1F381}`, label "Raffles", `<Link to="/raffles">`, testid `nav-v3-raffles`.
2. Dancers: emoji `\u{1F483}`, label "Dancers", `/dancers`, testid `nav-v3-dancers` (unchanged).
3. Community: `<a href={WHATSAPP_GROUP_URL} target="_blank" rel="noopener noreferrer">` (import from `src/lib/contactLinks.tsx`). Icon = the green WhatsApp logo as inline svg, 24x24, fill `#25D366`, `aria-hidden`; path = the `<symbol id="wa">` path in the mockup file, copy exactly. Label "Community". Testid `nav-v3-community`. Same bob animation class as the emoji buttons; `.nv3-wa i{height:24px;display:grid;place-items:center}`.
4. Profile: emoji `\u{1F60E}` (sunglasses face, replaces the lucide UserRound), label "Profile". KEEP all the existing profile logic untouched (account external `<a>`, signin, pending; same hrefs, aria-labels, testids). It now takes the emoji bob style (not the muted `nv3-st` style), label colour foreground.

REMOVED from the bar: Tickets button, Map button, the old bottom-row Search and Menu buttons. The map link stays on the landing page (not touched).
Header total must stay `--app-header-h: 114px` on phones: the offset the header and AppChrome spacer read. Logo row 44 + nav 66 + the 2px gradient line + 2px as in the mockup = 114. Measure the rendered header on the preview at 390x844 and confirm it equals the live (flag-off navV3 on) height; if it differs, say so, do not guess.
Keep `prefers-reduced-motion` rule, `:focus-visible` outline, and `NAV_V3_CSS` exported (the test imports it).

## Tests (update navV3Bar.test.tsx; vitest)
Flag OFF: no bar, header 60px (existing test). Flag ON: bar `md:hidden`; labels in order exactly `Raffles, Dancers, Community, Profile`; no Tickets, no Map anywhere in the bar; Raffles href `/raffles`; Dancers `/dancers`; Community href equals `WHATSAPP_GROUP_URL`, `target=_blank`, `rel` contains `noopener`; Search button calls openSearch; Menu button keeps aria-expanded and preload handlers; Profile table (account / account external / signin / pending / resolving / unavailable) unchanged hrefs; CSS contains `114px`, the 44px top boxes and `flex:1 1 0`. Run the new tests against the unfixed code first (they must fail), then fixed.

## Do not
Change the `navV3` default, any other flag, any other file's CSS, the landing page, `/account` or `/account/my-tickets`. Run `gh api` (use `git fetch` and `git show`). Add any copy not in this brief. Use rem sizes (html is 13.5px on phones: explicit px only).

## Definition of done
Unit tests green; `npm run lint`; `npm run pre-ship` as far as applicable; one PR, flag off. PR body "Verified on real data" block. Handover must list under "Not verified": the flag-on look at 390x844 (owner's walk does that), and OPEN QUESTION for the owner: whether `/account` (Profile) shows the user's tickets and a guest path, since the Tickets button is gone (read `src/pages` for `/account` and `/account/my-tickets` and report in two lines, change nothing).
