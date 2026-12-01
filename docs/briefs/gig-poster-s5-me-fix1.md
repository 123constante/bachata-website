Branch: claude/gig-poster-s5-me
Size: 3 files, 200 lines
Brief-version: 1
Model: sonnet
Lane: normal

# WEBSITE: Gig Poster S5 Me -- review r1 fixes (PR #2647, flag OFF)

PR #2647 (Me tab in the poster look) got BLOCK at review r1. Fix on the SAME branch and push to the SAME PR. Flag off = Me exactly as today.
Read: `git fetch origin brief/gig-poster-s5-me claude/review-2647-r1 && git show origin/brief/gig-poster-s5-me:docs/briefs/gig-poster-s5-me-fix1.md`. Original brief: `docs/briefs/gig-poster-s5-me.md`, spec section 06: `docs/design/gig-poster-part1b.md` (both on brief/gig-poster-s5-me). Review: `git show origin/claude/review-2647-r1:docs/review/2647-r1.md`. NEVER run `gh api`.

## What the branch lacks
- Poster rules for the account-link panel -- grep: account-link-panel in posterMe.css

## Files
- `src/modules/dancer-app/screens/me/posterMe.css`
- `src/modules/dancer-app/screens/me/MeScreen.tsx` (class hooks only, if needed)
- `src/modules/dancer-app/screens/me/__tests__/posterMe.test.tsx`

## Fix
1. BLOCK (review finding 1): account-link panel (`[data-testid="account-link-panel"]`, MeScreen.tsx ~155, colours from tickets.css 60-71) readable on paper in every state (idle, linked list, error/failed): `.dt-linked-title` and `.dt-quiet-link` in `--b-ink`, `.dt-sheet-sub` in `--b-mute`, `.dt-link-bad` in `--b-red`; top margin so it does not butt the card. All under `.dancer-app[data-look="poster"]`. Do NOT edit tickets.css.
2. Finding 2: photo box. PersonAvatar sets `borderRadius:'50%'` inline: override with `!important` (allowed for an inline style) and reset the `.da-ring-avatar > *` box-shadow, so the photo fills the square striped box as spec `.photo`.
3. Finding 3: error-state "Try again" `<button>` in the poster outline look (ink border, ink text, paper bg), same as the error links.
4. Finding 4: NoProfileWayOut (`[data-testid="no-profile-way-out"]`, outside `.me-poster`) in the paper look: stub bg, ink 3px border, ink text, muted sub text, poster `.btn` for its main action.
5. Keep spec colours for the strength % and the main `.btn` (review finding 5: owner/spec matter). Do not change words, order, links or rows.

## Tests (finding 7)
- Remove the dead `?? fallback` (line ~59). Assert the role line text "Dancer &middot; London" (rendered as the middle dot), not just /London/.
- Add rows: loading, error (Try again present), no profile (way-out present), account-link panel idle + error (testids and text present), paused with a DIFFERENT profile shape from hidden.
- Add a CSS-scope test row: every new selector in posterMe.css starts with `.dancer-app[data-look="poster"]` (extend the existing scope test).
- Add a token-contrast test (pattern: grep `emberContrast.test.ts`): for each pair used for TEXT in posterMe.css (ink on bg, ink on stub, mute on bg, mute on stub, red on bg for the error line), compute WCAG contrast from the token hex values in gigPoster.css and assert >= 4.5 (red error line >= 3.0 is NOT enough: use >= 4.5; if `--b-red` on `--b-bg` fails, colour the error line `--b-ink` with a red left rule instead).

## PR body (finding 8)
Replace the bot placeholder with the template sections filled: what changed, "Verified on real data" (shapes tested), vitest output pasted, note that MeSettings hooks also restyle the preview (teaser) Me Settings block, "Not verified: browser walk (planner runs it)".

## Do not touch
gigPoster.css, tickets.css, DancerAppShell.tsx, home/*, nights/*, organiser/ui, screens/blocks*, screens/options/*, me/ui.tsx, me/model.ts, PersonAvatar.tsx, calendar/*, dialog.tsx, supabase/**, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
`npm run typecheck` shows no error in the listed files (3 known errors in ticketPickerB1.test.tsx only); `npx vitest run src/modules/dancer-app/screens/me` green (paste output in the PR body); pushed to claude/gig-poster-s5-me (PR #2647 updates).
