# Handover: mockup-dancers-r3b (Mockup R3-B Meet the Community, sections per role)

Ticket dt_03f536e7ae81. Brief: `docs/briefs/mockup-dancers-r3b.md` on branch `brief/mockup-dancers-r3b` (blob e577ad07).

## Done
- `docs/design/mockups/community-r3b.html` (new): the one self-contained mockup the brief asks for. Mockup commit: 5339e5c.
- PR #2818 was opened by the bot from branch `claude/mockup-dancers-r3b`. Not merged, not approved.
- Every item on the brief's prototype checklist was walked in headless Chromium at 390x844 (details in the body below).

## Left / needs a person
- **The PR description is still the bot stub (TO FILL).** This session could not write it: `gh pr edit` is refused here (no GraphQL) and the task forbids `gh api`. The finished body is below, already passing `check-pr-real-data-verified.mjs` and `check-pr-phone-qa.mjs` (both exit 0). Paste it into PR #2818.
- CI check results per job were not read (same reason: no GitHub API from this session).
- Real photos were never seen: the sandbox network blocks media.bachatacalendar.co.uk, so only the initial fallback was looked at. Open the file on a phone to judge photo cropping, mainly organiser logos in a circle.
- Preview URL not fetched (the Vercel API host is blocked by the sandbox network). The file sits under `docs/`, so a Vercel preview would not serve it anyway; open the file itself.

## Next steps
1. Paste the body below into PR #2818.
2. Owner opens `docs/design/mockups/community-r3b.html` on a phone and compares with the other round-3 mockup.

## Verified / Not verified
- tsc run on 5339e5c: 0 errors in branch files (`npx tsc --noEmit -p .` exit 0, no output; the branch touches no .ts/.tsx).
- `npm run check:mojibake`: clean. The mockup file is pure ASCII.
- `scripts/prepush-check.mjs` does not exist here; checked by hand: PR body label lines exact (checkers exit 0); no SQL, no new entry-point script.
- Not verified: real photos, a real phone, PR checks per job, preview URL.

## PR body, ready to paste

Mockup only: one self-contained HTML file, `docs/design/mockups/community-r3b.html`. No file under `src/` changed. Do not merge without the owner's look.

## Summary
- What changed: new phone mockup of the page renamed **Meet the Community**, in the whole /raffles look (near-black, gold glow, gold buttons; values from `src/pages/Raffles.css`). Layout for this round: SECTIONS per role (Dancers 15, DJs 8, Teachers 8, Organisers 8), each with a gold count, a 4-column grid of round photos with the name and city under, and a "See all ..." link.
- Controls: "Create a Profile" (gold fill) and "Book a Photoshoot" (gold outline, camera icon) side by side; "Any role" and "Any city" selects; working filter, "Showing X of N", "Clear filters", and an empty state ("No one matches. Clear filters to see everyone.").
- Decisions: the data array is `communityData`, one entry per person; someone in two roles (Gatica, Daniel Carbonero, Fadi Kassem, Joseph Davids) shows in both sections, so the sections add up to 39 cards while "Showing 35 of 35" counts people once. "Soto" / "Juan Soto" and "Mr M" / "Julian Mr M" are kept as separate entries because the snapshot names differ. Dancer lead/follow and nationality are not shown (the brief asks for name and city only). "Book a Photoshoot" is 15px, not 16px, so it stays on one line beside the other button.
- How to look at it: open `docs/design/mockups/community-r3b.html` in a browser. It is not part of the app build, so the Vercel preview does not serve it. Preview URL: not available from this session (the Vercel API is blocked by the sandbox network).

## Tap table
| Button | Destination | Prototype / OLD |
|---|---|---|
| Logo "Bachata Calendar" | home page | prototype (`href="#"`) |
| Search icon | site search | prototype (`href="#"`) |
| Menu icon | site menu | prototype (`href="#"`) |
| Create a Profile | create profile page | prototype (`href="#"`) |
| Book a Photoshoot | photoshoot booking page | prototype (`href="#"`) |
| Any role select | filters the page | prototype, working |
| Any city select | filters the page | prototype, working |
| Clear filters (link) | resets both selects | prototype, working |
| Person card | profile page | prototype (`href="#"`, `data-goes="profile page"`) |
| See all Dancers / DJs / Teachers / Organisers | that role's full list | prototype (`href="#"`) |
| Clear filters (empty state button) | resets both selects | prototype, working |

No OLD rows.

## Verified on real data
- Shapes surveyed: no new query; the file embeds the brief's read-only prod snapshot of 2026-12-04 unchanged (15 dancers, 8 DJs, 8 teachers, 8 organisers; cities London, Madrid, Birmingham; 4 people in two roles; two-word and "A & B" names). No person in the snapshot lacks a city or a photo.
- Checks run: headless Chromium walk of the file (counts per section, filters, clear, empty state, broken-photo fallback, no sideways scroll); `npx tsc --noEmit -p .` exit 0; `npm run check:mojibake` clean; file is pure ASCII.
- NOT verified: the real photos loading. The sandbox network blocks media.bachatacalendar.co.uk, so every card was seen with its gold initial fallback only; round photo cropping (and organiser logos inside a circle) needs a look on a real phone. A person with no city was not exercised with real data because the snapshot has none (the code leaves the city line out).

## Phone walk (docs-only PR, so no Phone QA section)
- Sizes checked: 390x844 (4 columns of 87px, no horizontal scroll, first row of people ends at 410px so it is visible without scrolling); also 360x740 (4 columns, both buttons on one line) and a 1280px desktop (390x844 frame centred on a neutral background).
- Walked: page load; role DJ (1 section, Showing 8 of 35); city Madrid (Dancers 8, Teachers 1); Teacher + Birmingham (1); DJ + Madrid (empty state, Showing 0 of 35); Clear filters link and empty-state button both reset to 35 of 35; forced a broken photo URL and got the initial circle.
- Not verified: a real phone (iOS Safari select styling, press glow by touch) and real photos, for the network reason above. Preview URL not fetched.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiBGm6HtVJaBZVGfp7j
