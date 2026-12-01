Branch: claude/gig-poster-fix-share-topbar
Size: 5 files, ~120 lines
Brief-version: 1
Model: sonnet
Lane: normal
Design: owner-approved round-2 Gig Poster design (r2 v3) https://claude.ai/artifact/ALPpq3FdfgEAjBMYwPLCLw ; live S5 Me look (posterMe.css) is the built reference.

# WEBSITE: Gig Poster LIVE fix A -- Home "Share my page" opens the phone share sheet; top-left site link becomes a calendar icon

Gig Poster is LIVE (VITE_ENABLE_GIG_POSTER=true in prod). Owner found on a phone: (1) poster plain Home "Share my page" row is a Link to `/app/page` (the old My page screen) instead of sharing; (2) in the poster top bar the bell overlaps the words "Bachata Calendar ↗". Owner decisions: Share = phone share sheet straight from Home; the top-left site link = a calendar icon + the small ↗ arrow, NO words. Work on a NEW branch from `main`. NEVER run `gh api`. A separate worker restyles `/app/page` (do NOT touch `screens/page/**`).

## Files
- `src/modules/dancer-app/screens/home/poster/PosterHomePlain.tsx`
- `src/modules/dancer-app/screens/home/poster/__tests__/PosterHomePlain.test.tsx`
- `src/modules/dancer-app/shell/DancerAppShell.tsx`
- `src/modules/dancer-app/theme/gigPoster.css`
- ONE shell test file that already covers the poster top bar (find it: `grep -rln "gp-site\|site-home-link" src tests`); if none covers flag ON, add the case to `tests/client/dancerAppShell.test.tsx`.

## Change
1. Share row (PosterHomePlain.tsx ~l.207-215). The share URL comes from the ONE existing source: `pageModel(profile).url` (`../../page/pageModel`), which is null when the page is not public. Enabled = `v.share.enabled && url !== null`. Enabled row becomes a `<button type="button" className="row" data-testid="poster-plain-share">` (same inner markup and icon) whose onClick calls `shareOrCopy(url, 'My dancer page')` from `../../options/optionsModel` -- the SAME call and title PageScreen uses. Outcomes: `shared`/`cancelled` = nothing shown; `copied` = a `role="status"` line "Link copied" under the row (testid `poster-plain-share-copied`); `manual` = a readOnly input with the URL, `aria-label="Link to my page"`, testid `poster-plain-share-field`, select-on-focus (mirror PageScreen.tsx l.127-130). Disabled row unchanged. Button must look identical to the other `.row` links: add in posterHomePlain.css ONLY if needed -- prefer a reset rule in gigPoster.css scoped `.dancer-app[data-look="poster"] button.row` (font inherit, width 100%, text-align left, no default border/background beyond what `.row` sets). Tap target >= 44px (explicit px).
2. "Preview my page" row stays a Link to PAGE_PATH (worker B restyles that page).
3. Top bar (DancerAppShell.tsx ~l.121-133, flag-ON branch only): replace the text "Bachata Calendar" with an inline calendar SVG (24x24 viewBox, stroke style like the existing arrow: rect body, two top rings, one header line) followed by the existing ↗ arrow svg. Keep `aria-label="Bachata Calendar home"`, `data-testid="site-home-link"`, the leave-guard onClick, `to="/"`. gigPoster.css `.gp-site`: tap target min 44x44px; calendar svg 22px, arrow keep 15px (target the two svgs by a class, e.g. `.gp-site .gp-cal` / `.gp-site .gp-ar`). Flag-OFF branch (`SiteHomeLink`) unchanged.
4. At 390px wide the bell, type label, switcher and the icon must not overlap: check the header flex; if the type label still crowds, let it shrink with ellipsis (`min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap`) scoped under the poster selector.

## Tests (table-driven; run each NEW test against unfixed main first, say in PR body it failed there)
- PosterHomePlain: share shapes x outcome: complete+active -> button; tap with `navigator.share` mocked resolves -> share called with `{ url: <pageModel url>, title: 'My dancer page' }`, no navigation to /app/page; share rejects AbortError -> nothing shown; no navigator.share + clipboard ok -> "Link copied"; no share + clipboard fails -> field with URL; incomplete -> disabled row, no button; paused (is_active false) -> disabled row.
- Shell flag ON: site link has aria-label "Bachata Calendar home", contains NO visible text "Bachata Calendar" (textContent trimmed is ''), contains 2 svgs; guard still runs on click. Flag OFF unchanged (existing test).

## Do not touch
`screens/page/**`, `homeOptionB.tsx`, `SiteHomeLink.tsx`, supabase/**, workflows, scripts/**, .env*.

## Done when
`npx vitest run src/modules/dancer-app tests/client/dancerAppShell.test.tsx` green (paste counts); `npm run typecheck` no new error in listed files; `npm run check:mojibake` clean; PR open from claude/gig-poster-fix-share-topbar to main, title `fix(dancer-app): poster Home Share opens the share sheet; top bar calendar icon (live fix)`, body from the template (no TO FILL), handover words in the PR body, no file under docs/.
