Branch: claude/gig-poster-s5-me
Size: 2 files, 80 lines
Brief-version: 1
Model: sonnet
Lane: normal

# WEBSITE: Gig Poster S5 Me -- review r2 fixes (PR #2647, flag OFF)

PR #2647 got BLOCK at review r2. Fix on the SAME branch, push to the SAME PR. Flag off = Me exactly as today.
Design spec (Me section): `git show origin/brief/gig-poster-s5-me:docs/design/gig-poster-part1b.md`.
Read: `git fetch origin brief/gig-poster-s5-me claude/review-2647-r2 && git show origin/claude/review-2647-r2:docs/review/2647-r2.md`. Earlier fix brief: `docs/briefs/gig-poster-s5-me-fix1.md` on brief/gig-poster-s5-me. NEVER run `gh api`.

## What the branch lacks
- ink colour for the way-out label span -- grep: `no-profile-way-out"] button > span > span` in posterMe.css

## Files
- `src/modules/dancer-app/screens/me/posterMe.css`
- `src/modules/dancer-app/screens/me/__tests__/posterMe.test.tsx`

## Fix
1. BLOCK (finding 1): "Sign out" in the no-profile way-out card is white (`text-[var(--fg)]` from SummaryRow.tsx:51) on cream. Add an ink rule for `[data-testid="no-profile-way-out"] button > span > span` (and any other text span in that card), same as the Settings-list rule at posterMe.css ~174-180. Every text in the card readable on cream.
2. Finding 2: keep the selector as is (it also styles the card on Home/Options/Page once Me CSS has loaded; that is fine as long as every text is ink on cream). Do NOT move rules to another file.
3. Finding 4: replace the always-true `ratio >= 0` assertion with a real check (e.g. the way-out label rule exists and sets an ink colour), and add a test that renders the REAL `NoProfileWayOut` (not the mock) under the poster look and asserts the "Sign out" label span is matched by the new rule (class/selector check; jsdom does not compute colours).
4. Finding 3: fill the PR body from the template (no TO FILL): what changed in fix1 + fix2, shapes tested, vitest output pasted, the teaser Settings restyle note, "Not verified: browser walk (planner runs it)".

## Do not touch
MeScreen.tsx, SummaryRow.tsx, NoProfileWayOut.tsx, gigPoster.css, home/*, nights/*, DancerAppShell.tsx, dialog.tsx, supabase/**, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
`npx vitest run src/modules/dancer-app/screens/me` green (paste in PR body); `npm run typecheck` no error in listed files; pushed to claude/gig-poster-s5-me.
