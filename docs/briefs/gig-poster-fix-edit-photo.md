Branch: claude/gig-poster-fix-edit-photo
Size: 5 files, ~260 lines
Brief-version: 1
Model: sonnet
Lane: normal
Design: owner-approved round-2 Gig Poster design (r2 v3) https://claude.ai/artifact/ALPpq3FdfgEAjBMYwPLCLw ; built references: `screens/me/posterMe.css` (S5 Me) and `screens/page/posterPage.css` (My page, PR #2662).

# WEBSITE: Gig Poster LIVE fix C -- Edit my profile (/app/me/edit) and Your photo (/app/me/photo) in the paper poster look

Gig Poster is LIVE (VITE_ENABLE_GIG_POSTER=true in prod). Walk found the same bug class as My page: `/app/me/edit` (EditScreen.tsx) and `/app/me/photo` (PhotoScreen.tsx) still have the OLD dark look on the cream poster paper. Seen at 390x844: Edit title white on cream (unreadable); the name card text and the "Hide my surname" row dark text on a dark card. Photo: title white on cream. Owner decision: restyle in the paper look, same approach as posterPage.css. Work on a NEW branch from `main` (fetch first; if PR #2662 is merged, posterPage.css is on main: copy its tokens and patterns). NEVER run `gh api`.

THESE SCREENS SAVE DATA. This is a LOOK-ONLY change: zero change to logic, handlers, state, validation, copy, DOM order, or which elements exist. Only `className` additions on existing elements and one css import per screen.

## Files
- `src/modules/dancer-app/screens/edit/EditScreen.tsx` (root class hook `edit-poster` on the `dancer-screen-edit` element, a few hooks on its own cards/rows if needed, `import './posterEdit.css'`; nothing else)
- `src/modules/dancer-app/screens/edit/posterEdit.css` (NEW)
- `src/modules/dancer-app/screens/photo/PhotoScreen.tsx` (root class hook `photo-poster` on the `dancer-screen-photo` section, hooks on its Cards / StickyActions if needed, `import './posterPhoto.css'`; nothing else)
- `src/modules/dancer-app/screens/photo/posterPhoto.css` (NEW)
- `src/modules/dancer-app/screens/edit/__tests__/posterEditPhoto.test.tsx` (NEW)

Do NOT edit `fields.tsx`, `LanguagePicker.tsx`, `GoingPhotoSwitch.tsx` or any picker component: reach their elements with descendant selectors under `.edit-poster` (e.g. inputs, labels, selects, buttons, `[role="switch"]`, `[data-testid=...]`).

## Change
1. EVERY css rule scoped under `.dancer-app[data-look="poster"]` (flag OFF changes nothing). Tokens exactly as posterMe.css / posterPage.css: `var(--b-ink)`, `var(--b-stub)`, `var(--b-red)`, `var(--b-bg)`; cards 3px solid ink border, radius 4px, stub background, `box-shadow: 5px 5px 0 var(--b-ink)`, ink text; title h1 ink 28px/800/-0.03em; section headings like `.page-poster-h`. Poster stays LIGHT in dark mode (no prefers-color-scheme overrides). Explicit px sizes only (phone html font-size ~13.5px). Tap targets keep >= 44px.
2. Edit: cover EVERY visible part: header back chevron (ink), title, return note, top error card + Retry, the main card (photo row, name, Change photo link), every field label/input/textarea/select/picker trigger (cream bg, ink text, ink 2px border, focus ring visible in ink or red), bio counter, WhatsApp block + its on/off switch (both states readable, on = ink fill cream text), "Hide my surname" row, field error lines (keep `var(--danger)` or `var(--b-red)`, readable on cream), Save button = primary ink pill (cream text) incl. DISABLED readable (text contrast >= 4.5:1), save reason / save error / saved lines, Back link, Discard button. Picker popovers/dialogs that portal OUTSIDE `.dancer-app` are out of scope: leave them; list them under Not verified.
3. Photo: every phase: intro card, offline note, pick (Take photo / Choose from my photos buttons in StickyActions), refusal note, crop (crop box, zoom slider, Done), preview + failure note, Use this photo (primary ink pill) / Another (outline ink pill), Back link. StickyActions bar background = paper `var(--b-bg)`, sitting fully ABOVE the torn bottom strip (`.gp-bbw`) at 390x844 (copy what posterPage.css does for `.page-poster-actions`).
4. Use HTML entities in JSX, never raw Unicode punctuation.

## Tests (mirror posterPage.test.tsx / posterMe.test.tsx)
Edit shapes: complete profile, empty profile (no photo, no bio, no city), field error shown, top error, save disabled with reason, saved. Photo phases: intro/pick, refusal, crop, preview, failure. For each: DOM identical poster vs off (only class names may differ); every class hook the css selects exists in some rendered DOM (parse selectors with readFileSync); every rule in both css files starts with `.dancer-app[data-look="poster"]`. Plus one test per screen: with poster on, the save / use-photo handler is called exactly as with poster off (one click = one call, same args). Run the new test against unfixed main first and say in the PR body it failed there.

## Do not touch
`editModel.ts`, `fields.tsx`, `photoFlow.ts`, `cropModel.ts`, `decodeImage.ts`, `uploadFailure.ts`, `screens/home/**`, `screens/page/**`, `screens/me/**`, `shell/**`, `theme/**`, `organiser/**`, `src/components/ui/dialog.tsx`, supabase/**, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
`npx vitest run src/modules/dancer-app` green (paste counts); `npx tsc --noEmit -p .` no new error; `npm run check:mojibake` clean; at 390x844 with flag ON, /app/me/edit and /app/me/photo (pick + crop phases) described or screenshotted in the PR body, saying the title, the name card and "Hide my surname" are ink on cream; PR open from claude/gig-poster-fix-edit-photo to main, title `fix(dancer-app): Edit profile and Your photo in the poster paper look (live fix)`, body from the template (no TO FILL), handover words in the PR body, no file under docs/.
