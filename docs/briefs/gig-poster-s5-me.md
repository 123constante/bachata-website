Branch: claude/gig-poster-s5-me
Size: 3 files, 260 lines
Brief-version: 2
Model: sonnet
Lane: normal

# WEBSITE: Gig Poster part 1b, slice S5 -- Me tab in the poster look (flag OFF)

The poster shell (S1, website#2607) paints the app paper-cream when `GIG_POSTER_ENABLED` (src/modules/dancer-app/shell/gigPosterFlag.ts) is on. The Me tab still draws dark cards and white text, so on paper its headings vanish ("Me" white on cream; "Profile strength" dark on dark). This slice restyles Me to mockup section 06. Flag off = Me exactly as today.
Read this brief with `git fetch origin brief/gig-poster-s5-me && git show FETCH_HEAD:docs/briefs/gig-poster-s5-me.md`. Spec (CSS + markup VERBATIM, section 06): `git show FETCH_HEAD:docs/design/gig-poster-part1b.md` from the same fetch. NEVER run `gh api`.

## What main lacks
- Poster styles for the Me tab -- grep: posterMe

## Files
- `src/modules/dancer-app/screens/me/posterMe.css` (new; EVERY rule under `.dancer-app[data-look="poster"]`)
- `src/modules/dancer-app/screens/me/MeScreen.tsx` (import the css; small class hooks only)
- `src/modules/dancer-app/screens/me/__tests__/posterMe.test.tsx` (new)

## Build
1. Port mockup 06 onto the EXISTING Me DOM: profile card (`me-card`: ink 3px border, stub background, 5px ink shadow), photo box, name (`me-name`) + role line (`me-role-city`), strength meter (`.meter` look: label + % + bar) on the existing StrengthBar, next step line, main action as the poster `.btn`, link rows as poster `.row` (ink rule under each, arrow), disabled public-page row with its reason (`.dis` / `.why` look), "Settings" heading as poster `h3`, the "Back to the Bachata Calendar website" row as `.backsite`, paused card (`me-paused`) readable (red border, ink text).
2. Prefer CSS on existing `data-testid`s and elements. Where a rule needs a class, add it in MeScreen.tsx (a className is harmless when the flag is off because every rule is scoped). Do NOT edit shared components (`@/modules/organiser/ui`, `../blocks`, `./ui`, `../options/*`): style them from posterMe.css through the Me screen's testids.
3. Every state readable on paper: loading, error (QueryGate), no profile (NoProfileWayOut), paused, hidden page, account-link panel. Text never lighter than `--b-mute` on `--b-bg`/`--b-stub`. If inline `style=` props beat the CSS, add the class/attribute you need rather than `!important` sprawl; `!important` only against an inline style you cannot touch.
4. Sheets (Install, Feedback) open in a portal: if they render outside `.dancer-app`, leave them as they are.
5. Import the css at the top of MeScreen.tsx (scoped rules are inert when the flag is off). No dark-mode override (poster stays light). Tap targets >= 44px in px. HTML entities in JSX.
6. Do NOT change words, order, links or which rows show. Do NOT build anything not on the current Me screen.

## INVENTORY.md / coverage
posterMe.test.tsx, table-driven: flag on and off x (complete profile, 60% profile, hidden profile, paused, no photo). Assert: every testid that exists today still renders with the same text and href; the disabled row keeps `aria-disabled` and its reason; any class you added is present. Real shapes: name "Sofia Reyes", role line "Dancer &middot; London", strength 60%.

## Do not touch
gigPoster.css, DancerAppShell.tsx, home/poster/*, nights/*, organiser/ui, screens/blocks*, screens/options/*, me/ui.tsx, me/model.ts, calendar/*, dialog.tsx, supabase/**, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
`npm run typecheck` shows no error in the listed files (main has 3 known errors in ticketPickerB1.test.tsx: ignore those only); `npx vitest run src/modules/dancer-app/screens/me` green (paste output); PR opened on the Branch above, body from the PR template, "Not verified: browser walk (planner runs it)".
