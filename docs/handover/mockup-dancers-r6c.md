# Handover: Mockup R6-C Meet the Community, Swipe the grid

Ticket: dt_b6cee6315feb. Branch: `claude/mockup-dancers-r6c`. Brief: `docs/briefs/mockup-dancers-r6c.md` on `brief/mockup-dancers-r6c`.

## Done
- `docs/design/mockups/community-r6c.html` (new, one self-contained file, ASCII only, no app code touched).
- Walked at 390x844 with touch swipes; results are in the PR body below.

## Left: needs owner
- **The PR is NOT open.** `gh pr create` was refused in the cloud session (GitHub GraphQL is blocked there) and the worker rules forbid `gh api`. Open it by hand:
  https://github.com/123constante/bachata-website/pull/new/claude/mockup-dancers-r6c
  Title: `Mockup R6-C: Meet the Community, Swipe the grid`. Body: paste the block under "PR body" below (both body checks exit 0 on it).
- Checks per job: none seen. No PR exists, so no PR workflow has run.
- No preview URL: the file is under `docs/`, which the Vercel build does not serve.

## One thing to judge
On first load the title is "Everyone" and the spec hides "See all >" for Everyone and Dancers. The link to the Teachers page shows only after 3 swipes or a tap on the 4th segment, and the segments have no text labels. So the checklist line "a way to the Teachers page is visible without scrolling" holds only after switching role. A fix would be a small tweak (for example open on Teachers, or label the segments) but that was outside the spec, so it is not done.

## Verified / Not verified
- Verified: 390x844 walk (all 5 roles show people: 33 / 15 / 8 / 8 / 8; 4 columns; no sideways page scroll; 50px threshold; vertical scroll kept; every destination toast; reduced motion). First row of people: 274px to 422px. `npm run check:mojibake` clean. PR body checks exit 0.
- tsc run on 3c39950: 0 errors in branch files (0 errors repo-wide; the branch adds no TypeScript).
- Not verified: real photos (sandbox cannot reach the media host, cards showed the initial fallback), a real phone, Safari, 360x640, any CI job, any preview.
- `scripts/prepush-check.mjs` does not exist here. By hand: PR body label lines exact; no SQL, no new scripts.

## PR body

## Tap table (every tap that leaves the page)

| Control | Destination | Prototype |
| --- | --- | --- |
| "See all >" beside the role title (DJs, Teachers, Organisers only) | DJs page / Teachers page / Organisers page | Toast "Goes to: Teachers page" (or DJs / Organisers) |
| Any person card | That person's profile page | Toast "Goes to: profile page" |
| Create a Profile | Create a profile | Toast "Goes to: create a profile" |
| Book a Photoshoot | Book a photoshoot | Toast "Goes to: book a photoshoot" |
| Footer pill: Browse all Teachers | Teachers page | Toast "Goes to: Teachers page" |
| Footer pill: Browse all DJs | DJs page | Toast "Goes to: DJs page" |
| Footer pill: Browse all Organisers | Organisers page | Toast "Goes to: Organisers page" |
| Header logo | Home page | Toast "Goes to: home page" |
| Header search / menu icons | Search / menu | Toast "Goes to: search" / "Goes to: menu" |

Stay-on-page controls: swiping the grid left or right, and tapping one of the 5 bar segments, switch the role (Everyone, Dancers, DJs, Teachers, Organisers).

## Summary
- Mockup only: one new self-contained file, `docs/design/mockups/community-r6c.html`. No file under `src/` changes. Do not merge; this is for the owner to judge on a phone.
- Round 6 idea C, **Swipe the grid**. Starts from the round 5 simple grid (r4d base with the dropdowns, "Showing X of N", Clear filters, empty state, "Jump to browse" and footer counts removed; footer heading is now "Browse by role").
- New between the hero and the grid: a gold role title (22px, weight 800), a "See all >" link on the right, a 5-segment bar with a sliding gold underline, and the hint "Swipe the grid to switch". Swiping the grid 50px or more sideways moves one role; the bar segments are tappable too. Reduced motion swaps with no slide. Up and down scrolling is untouched.
- **Where the first row lands at 844px tall:** the first row of people starts at 274px and ends at 422px (424px when a name wraps to two lines), so the whole first row and the next two rows are on screen without scrolling.
- **Way to the Teachers page, honestly:** on first load the title is "Everyone" and, per the spec, "See all >" is hidden for Everyone and Dancers. So the link to the Teachers page appears only after 3 swipes or one tap on the 4th segment; it then sits at 199px from the top, well above the fold. The segments carry no text labels, so a first-time visitor cannot tell which segment is Teachers. Checklist item "a way to the Teachers page is visible without scrolling" is therefore met only after switching role, not on the first screen. The "Browse all Teachers" pill is below the grid.
- Preview URL: none. The file lives under `docs/`, which the Vercel build does not serve; open the raw file from the branch on a phone instead.

## Verified on real data
- Shapes surveyed: no new query. The file uses only the people array already in the approved r4d mockup (read-only prod snapshot 2026-12-04): 15 dancers, 8 DJs, 8 teachers, 8 organisers, merged to 33 cards because 6 people hold two roles. No count is shown on the page.
- Checks run: browser walk at 390x844 with touch swipes (Chromium); each role shows people (Everyone 33, Dancers 15, DJs 8, Teachers 8, Organisers 8); 4 columns in every role; page and frame scroll width stay 390; a 35px drag does not switch; swiping past either end stays put; a vertical drag scrolls and does not switch; every destination tap shows its toast; reduced-motion run swaps with no animation; ASCII-only check; `npm run check:mojibake`.
- NOT verified: real photos. The sandbox cannot reach media.bachatacalendar.co.uk, so every card showed its gold initial fallback; the photo URLs are unchanged from the r4d file. Not tried on a real phone or on Safari. No Vercel preview. PR checks not seen by this worker.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiEut6zV6QB7hYu9kdB
