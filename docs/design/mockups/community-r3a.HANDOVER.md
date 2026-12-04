# Handover: Mockup R3-A Meet the Community, one grid

Ticket dt_2635accc0e01. Branch `claude/mockup-dancers-r3a`. Mockup commit 86a2ba9.

**PR: NOT opened.** `gh pr create` is refused in the cloud session (GraphQL blocked) and the worker rules forbid `gh api`, the only other route. Next step for whoever picks this up: open ONE PR from this branch to `main` titled "Mockup R3-A Meet the Community, one grid" with the body below (it passes `check-pr-real-data-verified.mjs` and `check-pr-phone-qa.mjs`, both exit 0). Do not merge. Checks per job: none ran, there is no PR.

Done: the mockup file, walked at 390x844, 360x640 and 1280x900. Left: open the PR; look at it with real photos on a phone.

tsc: not run, the branch touches no TypeScript file.

---

## Summary
- Mockup only: one new self-contained file, `docs/design/mockups/community-r3a.html`. No file under `src/` changes.
- Round 3, layout A of the renamed **Meet the Community** page: ONE grid, 4 columns, everyone mixed, a small gold role label on each card (Dancers first, then DJs, Teachers, Organisers).
- Look copied from `/raffles` (`src/pages/Raffles.css`): near-black page, fixed gold glow, gold title and kicker, gold gradient button, `#141417` cards with a gold line.
- Kept: "Create a Profile" (gold) and "Book a Photoshoot" (outline, camera icon) side by side; "Any role" / "Any city" dropdowns; "Showing X of N"; "Clear filters"; empty state "No one matches. Clear filters to see everyone."
- How to look at it: open the file from this branch in a phone browser (it is a docs file, so the Vercel preview does not serve it). Preview URL: not fetched, the Vercel API is blocked from this sandbox.
- Do not merge on my account: this is for the owner to judge.

### Decisions to check
- 39 snapshot rows become **33 cards**. Rows that share a photo are one person: Gatica (Dancer + Teacher), Daniel Carbonero, Fadi Kassem, Joseph Davids (DJ + Teacher), and two pairs spelled differently in the two lists, "Soto" / "Juan Soto" and "Mr M" / "Julian Mr M". For those two the fuller name is shown. Say if they are different people.
- The dancer sub-role in the snapshot (Leader / Follower) is not shown; the brief asks for the four role labels only.
- "Dancer · Teacher" is too long for one line in a 4-column card at the briefed letter-spacing, so it wraps to two lines (one card, Gatica).
- Mockup extra: any tap that would leave the page shows a small "Goes to: ..." pill instead of navigating.

### Tap table
| Button | Destination | prototype/OLD |
|---|---|---|
| Logo "Bachata Calendar" | home page | prototype |
| Search icon | search | prototype |
| Menu icon | menu | prototype |
| Create a Profile | create a profile | prototype |
| Book a Photoshoot | book a photoshoot | prototype |
| Any role dropdown | filters the grid in place | prototype |
| Any city dropdown | filters the grid in place | prototype |
| Clear filters (count row) | resets both filters | prototype |
| Clear filters (empty state) | resets both filters | prototype |
| Any person card | profile page | prototype |

### Prototype checklist
- [x] Opens at 390px, no sideways scroll, 4 columns, raffles look
- [x] All real people show, round, with names (33 cards from 39 rows)
- [x] Both buttons side by side, role and city filters work, Clear filters works, empty state works
- [x] First row of people visible without scrolling at 844px tall (first row ends at 408px)

## Verified on real data
- Shapes surveyed: the brief's read-only prod snapshot of 2026-12-04 (15 dancers, 8 DJs, 8 teachers, 8 organisers = 39 rows, 33 distinct photos); shapes met: one role, two roles, name spelled two ways across lists, couple names with "&", long organiser names, three cities (London, Madrid, Birmingham). No new database query was run.
- Checks run: headless Chromium walk of the file at 390x844, 360x640 and 1280x900: 4 columns, 33 cards, no horizontal scroll on page or frame, no card content clipped, no JS errors; role filter DJ = 8 of 33, Teacher = 8 of 33, city Birmingham = 1, DJ + Madrid = empty state, both Clear filters reset to 33 of 33; card tap shows "Goes to: profile page" and does not navigate; photo-fails path shows the gold initial on all 33 cards; `npm run check:mojibake` clean; file is ASCII only. tsc not run: the branch touches no TypeScript file.
- NOT verified: the real photos. media.bachatacalendar.co.uk is blocked from this sandbox, so every card was seen with its initial fallback only; how the photos and organiser logos crop inside the circle is unseen. Not seen on a real phone (iOS Safari select styling, sticky header). No Vercel preview URL. Contrast was chosen from the raffles palette, not measured with a tool.


