# Handover: Mockup R6-A, Meet the Community, Flick deck

Ticket dt_9aa961ef5687. Branch `claude/mockup-dancers-r6a`. Brief: `docs/briefs/mockup-dancers-r6a.md` on `brief/mockup-dancers-r6a` (blob e619f95e).

## Done
- `docs/design/mockups/community-r6a.html` (new, 600 lines, one self-contained file, ASCII only). Mockup commit: 6400945.
- Walked at 390x844 in headless Chromium; results are in the PR body below.

## Left: needs owner
- **The PR is NOT open.** `gh pr create` was refused (HTTP 403: GraphQL is not available from this session) and the task forbids `gh api`, which is the only other route. Open it by hand:
  https://github.com/123constante/bachata-website/pull/new/claude/mockup-dancers-r6a
  Title: `Mockup R6-A: Meet the Community, Flick deck`. Body: everything under "PR body" below (both body check scripts exit 0 on it).
- No checks per job to report: with no PR, no `pull_request` workflow ran.
- Decide the card order (see "One deviation" in the PR body).
- Do not merge; do not add automerge-ok (the brief says never merge).

## Checks
- tsc run on 6400945: 0 errors in branch files (`npx tsc --noEmit -p .` exit 0; the branch holds no TypeScript).
- `npm run check:mojibake`: clean. `check-pr-real-data-verified.mjs`: exit 0. `check-pr-phone-qa.mjs`: exit 0 (no UI path changed).
- `scripts/prepush-check.mjs` does not exist here; hand check: label lines exact, no SQL, no new entry-point script.
- /code-review was not run: one docs mockup file, no app code.

## Not verified
- Real photos (media host blocked in the sandbox, so only the initial fallback was seen), a real phone, sizes other than 390x844, "differs from the other two ideas".

## PR body

Mockup only: one self-contained HTML file, `docs/design/mockups/community-r6a.html`. No file under `src/` changes. Do not merge; this is for the owner to judge on a phone.

## Tap table (every tap that leaves the page)
| control | destination | prototype |
| --- | --- | --- |
| Logo "Bachata Calendar" | home page | toast "Goes to: home page" |
| Search icon | search | toast "Goes to: search" |
| Menu icon | menu | toast "Goes to: menu" |
| Create a Profile | create a profile | toast "Goes to: create a profile" |
| Book a Photoshoot | book a photoshoot | toast "Goes to: book a photoshoot" |
| Teachers card: gold button "See all teachers" | Teachers page | toast "Goes to: Teachers page" |
| DJs card: "See all" link | DJs page | toast "Goes to: DJs page" |
| Organisers card: "See all" link | Organisers page | toast "Goes to: Organisers page" |
| Any person card in the grid | profile page | toast "Goes to: profile page" |
| Footer pill "Browse all Teachers" | Teachers page | toast "Goes to: Teachers page" |
| Footer pill "Browse all DJs" | DJs page | toast "Goes to: DJs page" |
| Footer pill "Browse all Organisers" | Organisers page | toast "Goes to: Organisers page" |

Taps that stay on the page: the five role cards (Everyone, Teachers, Dancers, DJs, Organisers) filter the grid; swiping the row does the same.

## Summary
- Round 6, idea A, Flick deck: a sideways row of big role cards sits between the hero and the grid. The card resting at the left edge is the active one (gold border and glow) and the grid shows only that role. Tapping a card activates it and slides it to the left edge.
- Built from the approved round 5 simple grid (r4d file with the dropdowns, "Showing X of N", Clear filters, empty state, "Jump to browse" and footer counts removed). Footer heading is now "Browse by role", three pills, no counts. Hero is unchanged.
- **Where the first row of people lands at 844px tall:** its top edge is at 334px and its bottom at 482px, so the whole first row and all of rows two and three are on screen without scrolling (3 full rows plus the top of a fourth).

## One deviation from the brief, for the owner to decide
The brief lists the cards in the order Everyone, Dancers, DJs, Teachers, Organisers, and also asks that a way to the Teachers page is visible without scrolling. At 390px wide those two cannot both hold: in that order the Teachers card starts 474px in, off screen. I put Teachers second (Everyone, Teachers, Dancers, DJs, Organisers) so the gold "See all teachers" button is fully on screen on first load (button spans 179px to 333px across, 247px to 287px down). Swapping back to the listed order is a move of one HTML block.

Smaller choices: the Teachers card is 172 x 112 (others 150 x 96); "See all teachers" is 40px tall; the "See all" links have a 44px tall tap area. The Teachers count 32 is not shown anywhere, since the footer pills lose their counts and the button label was given exactly.

## Preview
No Vercel preview URL applies: the file is under `docs/`, which the site build does not serve. Open the raw file from the branch on a phone, or locally: `docs/design/mockups/community-r6a.html`.

## Prototype checklist
- [x] Opens at 390px, no sideways page scroll (page and frame scroll width both 390), 4 columns, raffles look unchanged
- [x] A way to the Teachers page is visible without scrolling (see the deviation above)
- [x] Switching roles filters the grid and every role shows at least one person: Everyone 33, Teachers 8, Dancers 15, DJs 8, Organisers 8
- [ ] Differs clearly from the other two ideas: not checked, the other two round 6 files were not in front of this worker

## Verified on real data
- Shapes surveyed: none queried by this worker. The people are the 39 rows of the read-only prod snapshot (2026-12-04) carried in the r4d file and matching the brief: 15 dancers, 8 DJs, 8 teachers, 8 organisers, merged to 33 cards because 6 people hold two roles. Shapes met: two-role people, a null dancer role, two-word and couple names, organiser logos, three cities.
- Checks run: headless Chromium walk at 390x844 of every role card by tap and by swipe, every row of the tap table for its toast, page and frame scroll width, column count, card sizes; ASCII-only check of the file; `npm run check:mojibake`; both PR body check scripts.
- NOT verified: real photos. The media host is blocked from the build sandbox, so every face in my walk was the gold initial fallback; that the photos load and crop well in the 38px overlapping faces is unchecked. Not checked on a real phone (touch swipe, iOS Safari scroll snap). Contrast was judged by calculation on the palette colours, not with a tool.

## Walk at 390x844
- Sizes checked: 390x844 only.
- Walked: first load, each of the five role cards by tap, one swipe of the row, every destination tap for its toast, bottom of the page with the three footer pills.
- Not verified: 360x640 and wider screens; a real phone.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiCCRgLKm77mxK72p6d
