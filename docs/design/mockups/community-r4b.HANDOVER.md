# Handover: Mockup R4-B Meet the Community, Role filter pills

Ticket dt_e72ea27464a2. Branch `claude/mockup-dancers-r4b`. Mockup commit ea74fc4. Brief: `brief/mockup-dancers-r4b` `docs/briefs/mockup-dancers-r4b.md` (blob 26782e4).

**PR: NOT opened.** The worker rules forbid `gh api`, and it is the only route that works in the cloud session (`gh pr create` is refused). Next step for whoever picks this up: open ONE PR from this branch to `main` titled "Mockup R4-B: Meet the Community, Role filter pills" with the body below (it passes `check-pr-real-data-verified.mjs` and `check-pr-phone-qa.mjs`, both exit 0; the Phone QA section is deleted on purpose, this is a docs-only PR). Do not merge. Checks per job: none ran, there is no PR.

Done: the mockup file, walked at 390x844 and 320x700. Left: open the PR; look at it with real photos on a phone.

tsc: not run, the branch touches no TypeScript file. `scripts/prepush-check.mjs` does not exist here; checked by hand: body label lines exact, no SQL, no new entry-point script.

---

### Tap table (pills)
| Pill | Destination | prototype |
|---|---|---|
| All | stays on Meet the Community; grid shows everyone (placeholder `href="#"` not needed, it is a button) | prototype |
| Dancers 15 | stays on the page; grid filtered to Dancers in place | prototype |
| DJs 27 | stays on the page; grid filtered to DJs in place | prototype |
| Teachers 32 | stays on the page; grid filtered to Teachers in place | prototype |
| Organisers 53 | stays on the page; grid filtered to Organisers in place | prototype |

## Summary
- Mockup only: one new self-contained file, `docs/design/mockups/community-r4b.html`. No file under `src/` changes.
- Round 4, pill idea B: **Role filter pills**. Started from the finished R3-A file; raffles look, both buttons, Any city, Showing X of N, Clear filters, 4 columns, round photos, role label per card and the real data array are unchanged.
- Under the two buttons: All, Dancers, DJs, Teachers, Organisers. Active = gold gradient with dark text; inactive = `#141417` with gold-line border, cream 13px weight 700, 36px high, radius 999px, small muted count.
- The pills replace the Any role dropdown. Any city stays a dropdown and now sits on the second pill row beside Organisers (same 36px pill shape) so no row is spent on it.
- How to look at it: open the file from this branch in a phone browser (it is a docs file, so the Vercel preview does not serve it). Preview URL: not fetched, api.vercel.com does not answer from this sandbox (a VERCEL_TOKEN is present; the request gets no reply).
- Do not merge on my account: this is for the owner to judge.

### Decisions to check
- **This idea does not leave the page.** The round's ask was pills that take the visitor to the Teachers / DJs / Organisers pages; a filter pill by definition filters in place, so no pill here goes to another page. That is the difference from the other pill ideas.
- **Pill number vs cards shown.** The pill numbers are the real prod totals from the brief (Dancers 15, DJs 27, Teachers 32, Organisers 53). The file only holds the sample of real people the brief supplied (8 DJs, 8 teachers, 8 organisers, all 15 dancers), so tapping "DJs 27" shows 8 cards and "Showing 8 of 33". Nobody was invented to fill the gap.
- **"All" has no number.** No real de-duplicated total was supplied (the four counts overlap: some people are DJ and Teacher), so none is shown.
- Five pills do not fit one 390px row at the briefed size, so they wrap: four on row one, Organisers plus Any city on row two.
- **Fold:** the pills do NOT push the first row below the fold. First row of people sits at 294px to 442px of 844px (R3-A: ends at 408px).

### Other taps (unchanged from R3-A)
| Button | Destination | prototype |
|---|---|---|
| Logo, Search, Menu | home page, search, menu | prototype |
| Create a Profile / Book a Photoshoot | create a profile / book a photoshoot | prototype |
| Any city dropdown | filters the grid in place | prototype |
| Clear filters (count row and empty state) | resets pill to All and city to Any city | prototype |
| Any person card | profile page | prototype |

### Prototype checklist
- [x] Opens at 390px, no sideways scroll, 4 columns, raffles look unchanged
- [x] The pills from the spec are visible and 36px high
- [x] Filters still work, Clear filters works
- [x] Differs clearly from the other pill ideas (filters in place, never leaves the page)

## Verified on real data
- Shapes surveyed: the brief's read-only prod snapshot of 2026-12-04, already in the R3-A file (39 rows, 33 people after merging shared photos); shapes met: one role, two roles, three cities (London, Madrid, Birmingham), a role and city pair with nobody in it (DJ + Madrid). Pill counts are the brief's prod counts. No new database query was run.
- Checks run: headless Chromium walk at 390x844 and 320x700: no horizontal scroll on page or frame, 4 columns, 33 cards, no JS errors; each pill tap sets the active pill and filters (Dancers 15, DJs 8, Teachers 8, Organisers 8 of 33); DJs + Madrid = empty state with a Clear filters button; both Clear filters reset to All / Any city / 33 of 33; Birmingham = 1; card tap shows "Goes to: profile page"; all five pills measure 36px high; file is ASCII only; `npm run check:mojibake` run. tsc not run: the branch touches no TypeScript file.
- NOT verified: the real photos (media.bachatacalendar.co.uk is blocked from this sandbox, every card was seen with its gold initial only). Not seen on a real phone (iOS Safari select styling inside the pill row). No Vercel preview URL. At 320px wide the pills wrap to three rows (no sideways scroll, 4 columns kept); only measured, not looked at. Contrast was taken from the R3-A palette and reasoned, not measured with a tool.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiDDTDvdztLyRHnMJcY
