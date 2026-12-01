Branch: claude/gig-poster-fix-mypage
Size: 3 files, ~200 lines
Brief-version: 1
Model: sonnet
Lane: normal
Design: owner-approved round-2 Gig Poster design (r2 v3) https://claude.ai/artifact/ALPpq3FdfgEAjBMYwPLCLw ; live S5 Me look (posterMe.css) is the built reference.

# WEBSITE: Gig Poster LIVE fix B -- My page (/app/page) in the paper poster look

Gig Poster is LIVE (VITE_ENABLE_GIG_POSTER=true in prod). Owner found on a phone: `/app/page` (PageScreen.tsx, reached from Home "Preview my page") still has the OLD dark look on the cream poster paper: white title on cream, dark text on dark cards = unreadable. Owner decision: restyle My page in the paper look, same way Me was done in S5 (see `src/modules/dancer-app/screens/me/posterMe.css` + `MeScreen.tsx` `.me-poster*` classes + `screens/me/__tests__/posterMe.test.tsx`). Work on a NEW branch from `main`. NEVER run `gh api`. A separate worker changes Home and the top bar (do NOT touch `screens/home/**`, `shell/**`, `theme/**`).

## Files
- `src/modules/dancer-app/screens/page/PageScreen.tsx` (class hooks + one css import ONLY; no logic, no copy change)
- `src/modules/dancer-app/screens/page/posterPage.css` (NEW)
- `src/modules/dancer-app/screens/page/__tests__/posterPage.test.tsx` (NEW)

## Change
1. PageScreen.tsx: add `page-poster*` class hooks (section root `page-poster`, look card, views tile, sticky actions, why line, copied line, share field) and `import './posterPage.css'`. DOM otherwise identical flag on/off.
2. posterPage.css: EVERY rule scoped under `.dancer-app[data-look="poster"]` (flag OFF changes nothing). Copy the S5 Me look tokens exactly (`var(--b-ink)`, `var(--b-stub)`, `var(--b-red)`, `var(--b-bg)`; cards: 3px solid ink border, radius 4px, stub background, `box-shadow: 5px 5px 0 var(--b-ink)`; title h1 ink 28px/800/-0.03em; section headings like `.me-poster-h`). Cover EVERY state: loading card, error card + Try again + Message us, no-profile way out, look list (done tick disc ink fill / not-done ring ink line, not-done text muted ink not grey-on-grey), views tile (count, detail, loading, error, retry), sticky actions: View my page = primary ink pill (cream text), Share my page = outline ink pill, both min-height 46px; DISABLED pills visibly disabled but readable (contrast >= 4.5:1 for their text), why line + Edit my profile / Account settings link in ink, "Link copied" line, manual share field (cream bg, ink text, ink border). Sticky actions bar background = paper `var(--b-bg)` so it never shows dark, and it must sit fully ABOVE the torn bottom strip (`.gp-bbw`) at 390x844 -- check the bottom offset the shell gives other screens. Poster stays LIGHT in dark mode (no prefers-color-scheme overrides). Explicit px sizes only (phone html font-size ~13.5px).
3. Use HTML entities in JSX, never raw Unicode punctuation.

## Tests (mirror posterMe.test.tsx)
Table-driven over shapes: complete+active (url), incomplete (not ready reason + Edit my profile), paused (paused reason + Account settings), no photo, loading, profile error, numbers loading/error/ok. For each: DOM identical poster vs off; every class hook the css selects exists in the rendered DOM (parse selectors from posterPage.css with readFileSync, like posterMe.test); every rule in posterPage.css starts with `.dancer-app[data-look="poster"]`. Run the new test against unfixed main first and say in the PR body it failed there.

## Do not touch
`pageModel.ts` (worker A reads it), `screens/home/**`, `shell/**`, `theme/**`, `screens/me/**`, `organiser/ui`, supabase/**, workflows, scripts/**, .env*.

## Done when
`npx vitest run src/modules/dancer-app` green (paste counts); `npm run typecheck` no new error; `npm run check:mojibake` clean; screenshot at 390x844 of /app/page flag ON (complete and incomplete) attached or described in PR body; PR open from claude/gig-poster-fix-mypage to main, title `fix(dancer-app): My page in the poster paper look (live fix)`, body from the template (no TO FILL), handover words in the PR body, no file under docs/.
