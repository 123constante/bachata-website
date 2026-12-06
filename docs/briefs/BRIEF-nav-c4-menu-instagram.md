# BRIEF: nav C4 fix, Instagram replaces Community in the Menu (Website)

Size: 4 files, 90 lines
Brief-version: 1
Lane: normal (look + link only, no saves, no money). Branch: claude/nav-c4-followup (PR website#2893 already open: push to it, no new PR). Owner said in chat 2026-12-06: "the instagram was meant to replace community in the menu". Counts as build-this. Flag defaults unchanged.

## Why
The branch swapped Community for Instagram in src/components/BottomNav.tsx, but src/components/AppChrome.tsx:100 renders BottomNav only when homePolish is off, so it is invisible in prod. The owner meant the MENU.

## Build
1. Revert src/components/BottomNav.tsx to origin/main and delete src/components/__tests__/bottomNavInstagram.test.tsx.
2. Menu, only when flags.navV3 is on (src/modules/home-polish/menuModel.ts + MenuSheetV2.tsx): replace the last browse row (id community, external) with an Instagram row: label "Instagram", href INSTAGRAM_URL from src/lib/contactLinks.tsx, external (Row already sets target _blank, rel noopener noreferrer), emoji \u{1F4F7}. Add optional `instagramHref?: string` to MenuInput; when set, the row has id `instagram` instead of `community` (and no WhatsApp icon). MenuSheetV2 passes `instagramHref: flags.navV3 ? INSTAGRAM_URL : undefined`. Flag off: Community WhatsApp row exactly as today. Keep the My tickets row as is.
3. Do not touch MenuSheet.tsx (old sheet) or feedEndRows output.
4. Tests (extend src/modules/home-polish/__tests__/menuSheetV2.test.tsx and homePolish.matrix.test.ts): flag on = Instagram row (href, target, rel), NO Community/WhatsApp row, My tickets present; flag off = Community row with WHATSAPP_GROUP_URL, no Instagram row; My tickets for signed out and signed in. New tests must fail against unchanged code first.
5. Rebase onto latest origin/main first (branch is behind main; final diff must show only these files). HTML entities in JSX. Files over 2 KB: scripts/safe-edit.py.

## Design
Owner-picked mockup option B: https://claude.ai/artifact/7DBo8VSu18t6d8oLdofJUZ (Menu row, copy sibling rows, no new colours or sizes).

## Not in scope
NavV3Bar.tsx, AppChrome.tsx, any other flag or screen.

## Done
Same PR, tests green, PR body: "Verified on real data: not applicable (links only)".
