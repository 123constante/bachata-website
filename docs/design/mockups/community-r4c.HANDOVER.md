# Handover: Mockup R4-C Meet the Community, Tappable card label

Ticket dt_5b13482a430b. Branch `claude/mockup-dancers-r4c`. Mockup commit 8a403e7.

**PR: NOT opened.** `gh pr create` is refused in the cloud session (HTTP 403, GraphQL blocked) and the worker rules forbid `gh api`, the only other route. Next step for whoever picks this up: open ONE PR from this branch to `main` titled "Mockup R4-C: Meet the Community, Tappable card label" with the body below (it passes `check-pr-real-data-verified.mjs` and `check-pr-phone-qa.mjs`, both exit 0). Do not merge. Checks per job: none ran, there is no PR.

Done: the mockup file, walked at 390x844. Left: open the PR; look at it with real photos on a phone.

tsc run on 8a403e7: 0 errors in branch files (exit 0; the branch touches no TypeScript file).

---

### Tap table
| Pill | Destination | prototype |
|---|---|---|
| DJ pill on a card | DJs page (`href="#"`, `data-goes="DJs page"`) | prototype |
| TEACHER pill on a card | Teachers page (`href="#"`, `data-goes="Teachers page"`) | prototype |
| ORGANISER pill on a card | Organisers page (`href="#"`, `data-goes="Organisers page"`) | prototype |
| DANCER pill on a card | stays here: sets "Any role" to Dancer and scrolls to the top | prototype |
| Photo, name or anywhere else on a card | profile page (`data-goes="profile page"`) | prototype |

## Summary
- Mockup only: one new self-contained file, `docs/design/mockups/community-r4c.html`, built from the finished R3-A mockup. No file under `src/` changes.
- Round 4, pill idea C, **Tappable card label**: the small gold role label on each card is now a real pill (gold line, 999px radius, 9px uppercase gold text, 2px 7px padding). Tapping it opens that role's own page. Tapping the photo, the name or the rest of the card still opens the person page.
- A person with two roles shows two pills, one under the other (6 cards: Gatica, Daniel Carbonero, Fadi Kassem, Joseph Davids, Juan Soto, Julian Mr M).
- New one-line hint under the filter row: "Tap a role to see all DJs, Teachers...".
- Everything else is R3-A unchanged: raffles look, both buttons, Any role / Any city, Showing X of N, Clear filters, 4 columns, round photos, same 33 people.
- How to look at it: open the file from this branch in a phone browser (it is a docs file, so the Vercel preview does not serve it). Preview URL: not fetched, the Vercel API is blocked from this sandbox.
- Do not merge on my account: this is for the owner to judge.

### Decisions to check
- **Dancer pill.** There is no separate Dancers page to send it to, so the DANCER pill filters this grid to Dancers instead of leaving the page. Say if it should be plain text or go somewhere else.
- **Pill height.** The spec says a 28px tap area and the checklist says 36px or more. The pill you see is 18px high; the tap area around it is 36px high and at least 44px wide.
- **Two pills stack.** "DJ" and "TEACHER" do not fit side by side in a 4-column card, so they sit one under the other. A row that holds a two-role person is 36px taller than a row that does not (192px against 156px).
- **Letter spacing** on the label went from 0.12em to 0.06em so ORGANISER fits inside the pill in a 4-column card (widest pill 74px, card inner width 79px).
- **Fold.** The pills do not push the first row below the fold: the first row of people ends at 474px of 844px (R3-A: 408px). The hint line adds 22px and the pills add the rest.

### Prototype checklist
- [x] Opens at 390px, no sideways scroll, 4 columns, raffles look unchanged
- [x] The pills from the spec are visible and 36px or more high (tap area 36px; the visible pill is 18px)
- [x] Filters still work, Clear filters works
- [x] Differs clearly from the other pill ideas (the other round 4 mockups were not opened; here the filter row is untouched and the only new control is on the card itself)

## Verified on real data
- Shapes surveyed: the brief's read-only prod snapshot of 2026-12-04 (15 dancers, 8 DJs, 8 teachers, 8 organisers = 39 rows, 33 cards, 39 pills); shapes met: one role, two roles (6 people), Dancer with no page of its own, the longest label (ORGANISER), long organiser names, three cities. No new database query was run.
- Checks run: headless Chromium walk of the file at 390x844 with touch: 4 columns, 33 cards, 39 pills, no horizontal scroll on page or frame, no pill wider than its card, no JS errors; hit test on a two-role card (photo, name and city land on "profile page", the two pills land on their own targets); taps on DJ, TEACHER and ORGANISER pills show "Goes to: DJs page / Teachers page / Organisers page"; DANCER pill sets the role filter (15 of 33) and shows Clear filters; role DJ = 8, Teacher + Birmingham = 1, Madrid = 8, Organiser + Madrid = empty state with its Clear filters button, both Clear filters reset to 33 of 33; contrast computed: gold pill text on card 12.8:1, muted hint on page 6.3:1; `npm run check:mojibake` clean; file is ASCII only; `npx tsc --noEmit -p .` exit 0 (the branch touches no TypeScript file).
- NOT verified: the real photos. media.bachatacalendar.co.uk is blocked from this sandbox, so every card was seen with its gold initial only. Not seen on a real phone. No Vercel preview URL. 360x640 was not walked. No CI job has run: there is no PR yet.

## Phone QA
- Sizes checked: 390x844 (headless Chromium, touch on)
- Walked: `docs/design/mockups/community-r4c.html` top to bottom; every pill kind tapped, photo and name tapped, both filters, both Clear filters, empty state.
- Not verified: real photos (media host blocked here), a real phone, 360x640.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiDvsMTu72ZLr1apNCv
