# Handover: Mockup R6-B Meet the Community, Teacher banner plus flick strip

Ticket: dt_e6ab0cd2eb0e. Branch: `claude/mockup-dancers-r6b`. Brief: `docs/briefs/mockup-dancers-r6b.md` on `brief/mockup-dancers-r6b` (blob bf489bac).

## Status
- Done: `docs/design/mockups/community-r6b.html` built, walked at 390x844, pushed (mockup commit c02663e).
- **PR NOT opened (needs owner).** `gh pr create` was refused by the sandbox (GraphQL blocked) and the worker rules forbid `gh api`. Open it by hand:
  https://github.com/123constante/bachata-website/pull/new/claude/mockup-dancers-r6b
  Title: `Mockup R6-B: Meet the Community, Teacher banner plus flick strip`
  Body: everything under "PR body" below (both body checks exit 0 on it).
- Checks per job: none ran, because no PR exists yet.
- tsc: not run. The branch has no TypeScript file (one .html and this .md).
- Preview URL: needs owner. A VERCEL_TOKEN is present but api.vercel.com is not reachable from the sandbox; a `docs/` file is not in the site build anyway.
- No automerge label: the file is over 400 lines and the brief says do not merge.

## Left / next steps
1. Owner opens the PR with the body below and looks at the file on a phone.
2. Compare with the other two round 6 ideas (not on this branch, so that checklist line is unticked).

---

# PR body

Mockup only. One self-contained HTML file under `docs/`. No app code, nothing under `src/`. Do not merge on my say-so; this is for the owner to judge on a phone.

## Tap table (every tap that leaves the page)

| Control | Destination | Prototype |
|---|---|---|
| "See all teachers" gold button in the Teachers band (top of page) | Teachers page | Toast "Goes to: Teachers page" |
| Create a Profile (hero) | Create a profile | Toast "Goes to: create a profile" |
| Book a Photoshoot (hero) | Book a photoshoot | Toast "Goes to: book a photoshoot" |
| Any person card in the grid | That person's profile page | Toast "Goes to: profile page" |
| "Browse all Teachers" footer pill | Teachers page | Toast "Goes to: Teachers page" |
| "Browse all DJs" footer pill | DJs page | Toast "Goes to: DJs page" |
| "Browse all Organisers" footer pill | Organisers page | Toast "Goes to: Organisers page" |
| Logo (header) | Home page | Toast "Goes to: home page" |
| Search icon (header) | Search | Toast "Goes to: search" |
| Menu icon (header) | Menu | Toast "Goes to: menu" |

The five role pills in the flick strip (Everyone, Dancers, DJs, Teachers, Organisers) do NOT leave the page: they filter the grid in place, so they show no toast.

## Summary
- New file `docs/design/mockups/community-r6b.html`: round 6, idea B, **Teacher banner plus flick strip**.
- Base is the approved round 5 simple grid (built from the R4-D file with the two dropdowns, the "Showing X of N" line, Clear filters, the empty state, "Jump to browse" and the footer pill counts removed). Hero unchanged. Footer heading is now "Browse by role", 3 pills, no counts.
- Added between the hero and the grid:
  1. **Teachers band**: gold-edged card, 120px tall, heading "Learn from 32 teachers", 4 real teacher faces (the first four teachers in the snapshot: Chloe Poyiatz, Daniel Carbonero, Denisa Cremenea, Fadi Kassem; round, gold initial if a photo fails), gold gradient button "See all teachers".
  2. **Flick strip**: one thin row of 36px role pills that swipes sideways (scroll-snap, soft fade on the right edge as a "swipe me" hint). The active pill is gold with dark text; the tapped pill slides to the middle and the grid filters in place with a short fade-in (off when the phone asks for reduced motion).
- A person with two roles (for example DJ and Teacher) shows under both pills. Counts per pill: Everyone 33, Dancers 15, DJs 8, Teachers 8, Organisers 8.

## How far the top zone pushes the people down (390x844)
- Teachers band: y 178 to 298 (120px). "See all teachers" button: y 241 to 285, so the way to the Teachers page is visible without scrolling.
- Flick strip: y 306 to 342 (36px).
- **First row of people starts at y = 350 and ends at y = 498.** The band plus strip plus gaps add 172px between the hero buttons and the grid.
- 3 full rows of people (12 faces) are visible before scrolling; the 4th row is cut by the bottom edge.

## Preview
- Preview URL: not available from this worker. The Vercel API could not be reached from the sandbox, and a file under `docs/` is not part of the site build anyway. To view: open `docs/design/mockups/community-r6b.html` from the branch on a phone (raw file or any static host).

## Verified on real data
- Shapes surveyed: no new query. The file uses only the read-only prod snapshot of 2026-12-04 that is in the brief and already in the R4-D file: 15 dancers, 8 DJs, 8 teachers, 8 organisers = 39 rows, merged to 33 people (6 people hold two roles). The Teachers total 32 is the real count given in the brief.
- Checks run: Playwright walk at 390x844 (measurements above, each role pill, every destination tap and its toast, no page errors); ASCII-only grep; `npm run check:mojibake` (clean); `check-pr-real-data-verified.mjs` and `check-pr-phone-qa.mjs` on this body (both exit 0). Walk detail: no sideways page scroll (only the pill strip scrolls, 513px of pills in a 390px row); 4 columns; tapped Dancers, DJs, Teachers, Organisers, Everyone and each shows at least one person with the right roles; tapped every control in the tap table and read the toast; scrolled to the "Browse by role" footer.
- NOT verified: real photos. The sandbox cannot reach media.bachatacalendar.co.uk, so every face fell back to its gold initial in my walk (that proves the fallback, not the photos; the photo URLs are unchanged from R4-D). Not seen on a real phone, and 360x640 not checked. Touch swipe feel of the strip (checked by scroll width and by the tapped pill sliding to the middle, not by a finger). `tsc` not run: the PR has no TypeScript. No `/code-review` round: the diff is one docs mockup.

## Prototype checklist
- [x] Opens at 390px, no sideways page scroll, 4 columns, raffles look unchanged
- [x] A way to the Teachers page is visible without scrolling
- [x] Switching roles filters the grid and every role shows at least one person
- [ ] Differs clearly from the other two ideas (not checked: the other two round 6 files are not on this branch)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiE8UMPfDrLm9pHNiyT
