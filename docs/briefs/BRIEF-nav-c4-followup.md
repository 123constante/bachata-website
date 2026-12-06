# BRIEF: nav C4 follow-up, no duplicate Community, My tickets in Menu (Website)

Size: 3 files, 120 lines
Brief-version: 1
Lane: normal (look + link only, no saves, no money). Branch: claude/nav-c4-followup. Owner chose both items in chat 2026-12-06 (counts as build-this for this follow-up). All changes ONLY when `flags.navV3` is on. Flag off: byte-identical behaviour. Do NOT change any flag default.

## What main lacks
- extends: With navV3 on, the phone header shows Community (WhatsApp) twice: new bar (src/components/NavV3Bar.tsx) AND the lower row built from NAV_ITEMS / NAV_ITEMS_V2 in src/components/GlobalHeader.tsx (Organisers, Venues, Community).
- extends: With navV3 on the bar no longer links to My tickets, so a signed-out buyer has no path. My tickets is reachable only from DancerHome (/account).

## Design
Mockup C4 (owner-approved): docs/design/nav-c4-mockup.html.md (on claude/nav-c4-website history; artifact claude.ai/artifact/EirXXmAAojNceRz3NVfbCo). The lower row and Menu are not redrawn there: copy sibling styling, no new colours or sizes.

## Build
1. Lower row (phone, navV3 on only): replace the Community item with Instagram, link `INSTAGRAM_URL` from `src/lib/contactLinks.tsx`, external (target _blank, rel noopener noreferrer), same row styling/size as its siblings, label "Instagram", plus a plain Instagram glyph (lucide `Instagram` icon or simple svg, aria-hidden). Organisers and Venues unchanged. Computer bar and flag-off row unchanged.
2. Menu (navV3 on only): add one "My tickets" entry linking to `/account/my-tickets` (`MY_TICKETS_ACCOUNT_PATH` in src/lib/accountRouting.ts) in the Menu sheet that navV3 uses (`menuV2On()` picks MenuSheetV2 in src/modules/home-polish/). Match neighbouring entries' look. Shown to signed-out and signed-in alike (the page itself handles signed-out). Read how the sheet renders other entries first; add the entry the same way.
3. Tests: extend existing header/menu tests: flag on = lower row has Instagram (href, target, rel) and NO WhatsApp link there; Menu has My tickets link to /account/my-tickets; flag off = both unchanged. Run new tests against unchanged code first (they must fail).
4. Use HTML entities in JSX, never raw Unicode punctuation. Files over 2 KB: scripts/safe-edit.py.

## Not in scope
NavV3Bar.tsx itself, other flags, any other screen.

## Done
PR with flag off, tests green, "Verified on real data" block noting not applicable (links only).
