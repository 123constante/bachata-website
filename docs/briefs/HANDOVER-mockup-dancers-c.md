# Handover: mockup-dancers-c (ticket dt_7cdf93883517)

Status: work DONE, **PR NOT OPENED** (needs the orchestrator or owner).

## Done
- `docs/design/mockups/dancers-c.html`: Mockup C (most-optimal) of Meet Dancers, one self-contained file, commit 2a9a805.

## Left
- Open ONE PR, head `claude/mockup-dancers-c`, base `main`, title exactly:
  `Mockup C: Meet Dancers (most-optimal)`. Never merge.
  Why it is not open: `gh pr create` is refused in this cloud session (GraphQL blocked, HTTP 403),
  the worker prompt forbids `gh api`, and the GitHub connector failed to connect.
  The PR body below is ready and passes both body guards (exit 0, exit 0).
- Look at the mockup with real photos (see Not verified).

## Checks per job
- No PR, so no PR checks ran. Local: check:mojibake clean; check-pr-real-data-verified exit 0;
  check-pr-phone-qa exit 0 (no UI path, section not required).
- tsc run on 2a9a805: 0 errors in branch files (whole project exit 0; the branch has no .ts/.tsx).
- /code-review not run: one static mockup file under docs/, not a risky class.

## Ready PR body

## Summary
- Adds ONE self-contained mockup file, `docs/design/mockups/dancers-c.html`: Mockup C (most-optimal) of the Meet Dancers page, one of five for the owner to judge on a phone. Brief: `docs/briefs/mockup-dancers-c.md` on `brief/mockup-dancers-c` (sha b508d879).
- Mockup only. No file under `src/` changes. **Do not merge until the owner has judged it.**
- How to view: open the file from the branch in a browser (inline CSS and JS, no build step). On a phone the frame becomes the full screen and the decision notes sit below it.
- Preview URL: none for this file. Vercel builds a preview of the app for the push, but `docs/` is not part of the built site, so the mockup is not served there (needs owner: Vercel token to confirm the preview build itself).

### The 3 biggest decisions (also in the note panel beside the phone frame)
1. Faces first, hero gone: title plus one row holding both actions; two full rows of dancers are on screen at 390x844 before any scroll.
2. One sticky filter row with live counts (All, Dancers, Leaders, Followers, DJs, Teachers, Organisers); zero-count chips are dashed and lead to an empty state with two ways out.
3. Create a Profile is the only filled amber control (top, 16th tile, every empty state); Book a Photoshoot stays visible but outlined. Fuller profiles sort first.

### Prototype checklist
- [x] Opens at 390px with no sideways scroll (scrollWidth 390 = clientWidth 390; also 360)
- [x] All 15 real dancers show with real names (photos: see NOT verified)
- [x] First dancer row visible without scrolling at 844px tall (row 1 ends at 452px, row 2 at 684px)
- [x] Filter chips work and an empty state exists
- [x] Create a Profile and Book a Photoshoot are present
- [x] Style follows the most-optimal direction (the other four mockups were not visible to this worker)

### Tap table
| Button | Destination | Status |
|---|---|---|
| Bachata Calendar logo | Home page | prototype |
| Search icon | Site search | prototype |
| Menu icon | Site menu | prototype |
| Create a Profile (top, 16th tile, empty state) | Create a profile | prototype |
| Book a Photoshoot (top, foot link) | Book a photoshoot | prototype |
| Chips: All, Dancers, Leaders, Followers, DJs, Teachers, Organisers | Filter the wall in place | prototype (working) |
| Any dancer card (15) | Person page | prototype |
| Show all 15 dancers (empty state) | Reset filter to All | prototype (working) |

## Verified on real data
- Shapes surveyed: the 15-person read-only prod snapshot in the brief (2026-12-03), embedded unchanged. Shapes met: role present 4 / null 11; styles present 4 / empty 11 (longest list 5); nationality present 4 / null 11; city Madrid 8 / London 7; names with an ampersand 2; "Lead and Follow" 1 (counted under both Leaders and Followers). No new database query was run.
- Checks run: headless Chromium walk at 390x844, 360x640 and 1200x950: 15 cards, no page errors, no sideways scroll, every chip tapped (15 / 15 / 2 / 3 / 0 / 0 / 0), empty state and reset, sticky row stays at top after scroll, card tap shows its destination. `npm run check:mojibake` clean. Both PR-body guards exit 0.
- NOT verified: the real photos. The sandbox cannot reach media.bachatacalendar.co.uk, so every card was seen only with its coloured initial fallback; photo crop and text-on-photo contrast over real photos are unseen (the text sits on a scrim of at least 72% black). Not seen on a real phone. Flag emoji seen only in Chromium on Linux. Vercel preview not checked.
