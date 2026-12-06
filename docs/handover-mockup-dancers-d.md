# Handover: Mockup D, Meet Dancers (most-intuitive)

Ticket dt_66aa01f71df7. Branch `claude/mockup-dancers-d`. Brief `docs/briefs/mockup-dancers-d.md` on `brief/mockup-dancers-d`.

## Done
- `docs/design/mockups/dancers-d.html` (new, 399 lines, one self-contained file) in commit 7374066.
- Walked at 390x844 in headless Chromium; three issues found and fixed before the commit (chip row overflowed, sentence filter took three lines, One by one buttons fell below the bottom bar).

## Left
- **The pull request is NOT open.** `gh pr create` is refused in this session (GraphQL blocked) and the only other route, `gh api`, is forbidden by the worker rules. Someone with GitHub access must open it: title `Mockup D: Meet Dancers (most-intuitive)`, base `main`, head `claude/mockup-dancers-d`, body = the "PR body" section below (both body checks exit 0 on it). Do not add `automerge-ok`: the brief says never merge.
- No Vercel preview URL: `api.vercel.com` is blocked from the sandbox (needs owner: Vercel token / network rule). The file lives under `docs/`, so a preview would not serve it anyway.

## Verified / Not verified
- Verified: see "Checks run" in the PR body below.
- Not verified: real photos (media host blocked from the sandbox, only the coloured-initial fallback was seen); real-phone look of flag emoji and native pickers; PR checks per job (no PR, no GitHub API).
- tsc: not run, the branch touches no TypeScript file. `npm run check:mojibake`: passed on 7374066.

## Next steps
1. Open the PR as above.
2. Open the HTML file on a phone and check the 15 photos load and crop well.

---

# PR body

## Summary
- Mockup D of the Meet Dancers page in the **most-intuitive** direction, for the owner to judge against the other four. One self-contained file: `docs/design/mockups/dancers-d.html` (inline CSS and JS, no build step, no external scripts). No file under `src/` changes. **Do not merge** &mdash; this is a mockup to look at.
- Brief: `docs/briefs/mockup-dancers-d.md` on `brief/mockup-dancers-d`.
- What makes it intuitive: dancers first (no hero), one filter that reads as a sentence ("Show me everyone in any city dancing any style as leader or follower") so the chips and the picks cannot contradict each other, a familiar photo grid plus a "One by one" view with Back / Next, every tap target 44px or taller, Create a Profile and Book a Photoshoot fixed under the thumb, and empty states that say why and offer one-tap ways out.

How to look at it: open `docs/design/mockups/dancers-d.html` from this branch in a phone browser (the file is under `docs/`, so the Vercel preview does not serve it).

Preview URL: not available from this worker &mdash; needs owner: Vercel token (the token is set but `api.vercel.com` is blocked by this sandbox's network policy, so the URL could not be read).

## Tap table
| Button | Destination | prototype/OLD |
|---|---|---|
| Logo | home | prototype |
| Search icon | opens the name search box (works) | prototype |
| Search "Cancel" | closes search, clears the text (works) | prototype |
| Menu icon | site menu | prototype |
| View switch: Grid / One by one | changes the view (works) | prototype |
| Chips: All / Dancers / DJs / Teachers / Organisers | filters the list (works) | prototype |
| Sentence picks: city / style / leader or follower | filters the list (works) | prototype |
| Clear filters | resets every filter (works) | prototype |
| Dancer card (x15) | person page | prototype |
| One by one: Back / Next | previous / next person (works) | prototype |
| One by one: View profile | person page | prototype |
| Empty state: Show everyone / Any city / Any style / Leader or follower / Clear search | resets that filter (works) | prototype |
| Empty state: Create a Profile | create a profile | prototype |
| Bottom bar: Create a Profile | create a profile | prototype |
| Bottom bar: Book a Photoshoot | photoshoot booking page | prototype |

## Prototype checklist
- [x] Opens at 390px with no sideways scroll
- [x] All 15 real dancers show, with real names (photos: see NOT verified)
- [x] First dancer row is visible without scrolling at 844px tall (first card starts at y=330, bottom bar at y=773)
- [x] Filter chips work and an empty state exists
- [x] Create a Profile and Book a Photoshoot are present
- [x] Style follows the direction (light, plain, sentence filter); Mockup A is a dark navy hero with a 4-column grid

## Verified on real data
- Shapes surveyed: the brief's read-only prod snapshot of 2026-12-03, 15 people, embedded unchanged. Shapes in it: nationality present 4 / missing 11; role Leader 1, Follower 2, Lead and Follow 1, missing 11; city London 7, Madrid 8; styles empty 11, two styles 3, five styles 1; "since" present 1; two couple names with "&". No new database query was run.
- Checks run: headless Chromium walk at 390x844 and 1280x900 of the committed file: no horizontal scroll, 15 cards, every visible button, link and select at least 44x44px, chips All/Dancers show 15 and DJs/Teachers/Organisers show the empty state, London = 7, Zouk + leader = Lucas only, follower = Gatica, Thayna, Ricky, London + Zouk shows the no-match empty state with one-tap resets, name search "ric" = Ricky, card tap shows the person-page message, One by one Back/Next wrap and its buttons sit above the bottom bar. Missing fields are omitted, none invented. `npm run check:mojibake` passed (file is pure ASCII).
- NOT verified: the 15 real photos &mdash; this sandbox blocks `media.bachatacalendar.co.uk` (proxy 403), so the walk only saw the coloured-initial fallback; photo crop and loading must be checked on a real phone. Flag emoji and the native select pickers were not seen on a real iPhone or Android. No Vercel preview URL was obtained. `tsc` was not run: the PR touches no TypeScript file. PR checks were not read (this worker is not allowed to use the GitHub API).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiCkxmJSwHEqJA3sSk4
