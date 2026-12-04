# BRIEF: menu sheet v2 (match the nav v2 mockup), flag OFF

Owner click 2026-12-04: "Match the mockup", then "Build this". Mockup: https://claude.ai/artifact/By5MSavbL7xk81BqKzi3qs (source `~/.claude/plans/top-nav-v2-mockup.html`, CSS lines 65-75 and 136, markup `menuRows()` lines 243-249 and `phone()` line 261). The sheet must build IDENTICAL to it.

## Why
Nav v2 shipped the top bar (VITE_ENABLE_NAV_V2, live since 2026-11-30) but the menu sheet stayed the old full-screen list. The mockup draws a bottom sheet with a 3-column Explore grid. Build that.

Size: 5 files, 330 lines

## Step 0: INVENTORY.md BEFORE building
Write `INVENTORY.md` first (not committed to app code paths; put it in the PR body or docs/review): every row, state and control of (a) the mockup sheet, (b) the current `MenuSheet.tsx` / `menuModel.ts`, (c) the live phone header `GlobalHeader.tsx`, each cited file:line. List every GAP (anything in the old sheet that V2 drops: search bar, Light theme, Instagram, WhatsApp footer, Rate us, Support us, chevrons, bobbing) and every state (signed out, signed in, organiser, auth resolving, 390px and 360px width). End with a coverage count: "N of N inventory items built or deliberately dropped".

## Scope (max 5 files)
1. `src/lib/featureFlags.ts`: add `menuV2: import.meta.env.VITE_ENABLE_MENU_V2 === 'true'`. Default OFF.
2. NEW `src/modules/home-polish/MenuSheetV2.tsx`: the new sheet.
3. `src/components/GlobalHeader.tsx`: lazy-load and mount `MenuSheetV2` instead of `MenuSheet` ONLY when `flags.menuV2 && flags.navV2 && flags.searchV5`. Any other combination mounts the old `MenuSheet` exactly as today (the old sheet's search bar is the only phone search when searchV5 is off). Also point `preloadMenuSheet` at the same chunk.
4. NEW `src/modules/home-polish/__tests__/menuSheetV2.test.tsx`.
5. `.env.example`: one line for the flag.
Do NOT edit `MenuSheet.tsx` or `menuModel.ts` (reuse `menuRows()` as is: one mapping, never two copies).

## Phone layout (below md): bottom sheet, exact values
- Backdrop: full-viewport button, `position:fixed; inset:0; background:rgba(0,0,0,.6); border:0; padding:0; z-index:80`. aria-label "Close menu". Tap closes.
- Sheet: `position:fixed; left:0; right:0; bottom:0; max-height:88%; overflow-y:auto; background:#111; border-radius:20px 20px 0 0; z-index:81; padding:14px 12px 22px; display:flex; flex-direction:column; gap:10px`.
- Grab handle (first child, decorative, aria-hidden): `width:40px; height:4px; border-radius:4px; background:#444; margin:0 auto 4px`.
- Open animation only under `@media (prefers-reduced-motion:no-preference)`: `animation: up .22s ease-out`, `@keyframes up{from{transform:translateY(30%)}to{transform:none}}`.
- Account block `.wide`: `display:flex; gap:8px; flex-wrap:wrap`. Each account row: `flex:1 1 120px; flex-direction:row; justify-content:center; min-height:48px`, plus the row style below. The FIRST account row only (Sign in, or My profile) is amber: `background:#ffa600; color:#1a1200`.
- Heading "Explore": `margin:0; font:700 12px (site body font); color:#888; text-transform:uppercase; letter-spacing:.06em`.
- Explore grid: `display:grid; grid-template-columns:repeat(3,1fr); gap:8px`.
- Row/tile (all rows): `background:#1c1c1c; border:0; color:#f6f3ee; border-radius:12px; padding:10px 4px; font:600 13px; display:flex; flex-direction:column; align-items:center; gap:2px; min-height:64px; text-align:center`. Emoji span `font-size:20px`. Explicit px only (site html font-size is ~13.5px on phones, never rem).
- NO bobbing animation on the emojis (the mockup has none). NO chevrons, NO "Menu" title bar, NO X button, NO search bar, NO footer (theme, Instagram, WhatsApp, Rate us, Support us), NO support/search views.
- Rows and order come from `menuRows()` unchanged: account rows (Sign in | My profile, then Organiser dashboard + Sell tickets for organisers), then Explore: Dancers, Teachers, DJs, Organisers, Venues, For organisers, Festivals, City: London, Community (external, new tab).
- Same role logic as `MenuView`: organiser role from `fetchOrganiserHome`; while auth is resolving show no Sign in row.

## Computer layout (md and up): side panel
- Backdrop `rgba(0,0,0,.35)`. Panel: `position:fixed; right:16px; top:70px; bottom:auto; left:auto; width:380px; border-radius:16px; border:1px solid #2a2a2a; background:#111`, same padding, rows, grid. No grab handle, no slide animation.

## Behaviour (keep from old sheet)
role=dialog, aria-modal, aria-label "Menu", portal to body, body scroll lock, focus moves in and is trapped, Escape closes, focus returns to the menu button on close only if the page did not change, closes on any row tap and on route change.

## Tests (vitest, table-driven)
Role x rows matrix (signed out / signed in / organiser): exact labels and order, first account row amber, 9 Explore tiles, Community has target=_blank. Flag matrix: menuV2 on + navV2 + searchV5 = V2; any one off = old MenuSheet. Escape and backdrop close. No search input and no footer in V2.

## Rules
- JSX punctuation as HTML entities (`&mdash;` etc.). Files over 2 KB through `scripts/safe-edit.py` / `safe-write.py`.
- Flag OFF: zero change to anything live. PR body needs the "Verified on real data" block with an honest "Not verified" (menu has no saved data; shapes = the three roles).
- One branch, one PR, body from the template. Do NOT turn the flag on.
