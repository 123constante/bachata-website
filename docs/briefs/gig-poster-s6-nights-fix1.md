Branch: claude/gig-poster-s6-nights
Size: 5 files, 220 lines
Brief-version: 1
Model: sonnet
Lane: normal

# WEBSITE: Gig Poster S6 Nights -- review r1 fixes (PR #2648, flag OFF)

PR #2648 (Nights tab in the poster look) got BLOCK at review r1. Fix on the SAME branch and push to the SAME PR. Flag off = Nights exactly as today.
Read: `git fetch origin brief/gig-poster-s6-nights brief/gig-poster-s5-me claude/review-2648-r1 && git show origin/brief/gig-poster-s6-nights:docs/briefs/gig-poster-s6-nights-fix1.md`. Original brief: `docs/briefs/gig-poster-s6-nights.md` (same branch). Spec sections 05A/05B: `git show origin/brief/gig-poster-s5-me:docs/design/gig-poster-part1b.md`. Review: `git show origin/claude/review-2648-r1:docs/review/2648-r1.md`. NEVER run `gh api`.

## What the branch lacks
- Poster rules for NightsOff -- grep: NightsOff in posterNights.css or posterNights.test.tsx

## Files
- `src/modules/dancer-app/screens/nights/posterNights.css`
- `src/modules/dancer-app/screens/nights/NightsScreen.tsx` (class hooks only)
- `src/modules/dancer-app/screens/nights/nightsUi.tsx` (class hooks only)
- `src/modules/dancer-app/screens/nights/NightsOff.tsx` (class hooks only, no word/logic change)
- `src/modules/dancer-app/screens/nights/__tests__/posterNights.test.tsx`

## Fix
1. BLOCK (finding 1): the "going" switch is OFF in prod, so real users get NightsOff (`NightsOff.tsx`). Make every NightsOff text readable on paper ("Nights" heading in `--b-ink`, sub text `--b-mute`), in the same poster look as the empty state 05B. CSS first; add class hooks in NightsOff.tsx only if needed.
2. BLOCK (finding 2): the night-name rule (`posterNights.css` ~30) also hits the status stamp. Scope it so the stamp keeps its own look (e.g. `.nm > div:first-child > span:not(.<stamp class>)`). "Cancelled" stamp red, "Went" grey/mute, stamp size per spec.
3. Finding 6: PREFIX every short class you added (`.sec`, `.empty`, `.big`, `.st`, `.rate`, etc.) as `nights-poster-*` (like Me used `me-poster-*`), in both TSX and CSS. `NeonPartner.tsx` already uses `.sec`.
4. Finding 3: rate row text `--b-ink`, top margin 6px, plus spec indent and the rule under it (finding 8).
5. Finding 4: error-card "Try again" button in the poster outline look (ink border, ink text, paper bg).
6. Finding 5: put a space (or `aria-hidden` count with a visually separate span plus sr text) so screen readers hear "Upcoming, 2" not "Upcoming2". Keep the visible look.
7. Finding 8 spec gaps: empty-state heading 52px; stamp top margin 4px; place line one line with ellipsis (`white-space:nowrap; overflow:hidden; text-overflow:ellipsis; min-width:0`).
8. Leave stamp red colour as spec (finding 7). Do not change words, order, data reads or the rating save.

## Tests (finding 9)
Add rows: NightsOff with the going switch off and the poster flag on (heading present, has the poster class hook); "Place to be confirmed" text; "Cancelled" stamp text and that it carries the stamp class, not the night-name class; scope test: every selector in posterNights.css starts with `.dancer-app[data-look="poster"]` and every class it names is `nights-poster-*` or an existing testid/class.

## PR body
Fill the template sections (no TO FILL): what changed, shapes tested, vitest output pasted, "Not verified: browser walk (planner runs it)".

## Do not touch
gigPoster.css, DancerAppShell.tsx, home/*, me/*, nightsModel.ts, useMyNights.ts, nightsGoing.tsx, NightTicketQr.tsx, NeonPartner.tsx, partyChat*, organiser/ui, screens/blocks*, calendar/*, dialog.tsx, supabase/**, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
`npm run typecheck` shows no error in the listed files (3 known errors in ticketPickerB1.test.tsx only); `npx vitest run src/modules/dancer-app/screens/nights` green (paste output in PR body); pushed to claude/gig-poster-s6-nights (PR #2648 updates).
