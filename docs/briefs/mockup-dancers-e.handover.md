# Handover: Mockup E, Meet Dancers (most-professional)

Ticket dt_af6ad9b91f52. Brief: `docs/briefs/mockup-dancers-e.md` on branch `brief/mockup-dancers-e`.

## Done
- `docs/design/mockups/dancers-e.html` (new, self-contained, pure ASCII). Mockup commit: c571673.
- Every item on the brief's prototype checklist was checked in a headless walk (details in the PR body below), except the real photos.

## Left
- **The PR is NOT open.** `gh pr create` is refused in this session (GraphQL blocked) and the only other route is `gh api`, which the dispatch prompt forbids. Open it by hand from
  https://github.com/123constante/bachata-website/pull/new/claude/mockup-dancers-e
  with the title `Mockup E: Meet Dancers (most-professional)` and the body below (both body checks exit 0 on it).
- No `automerge-ok` label: the brief says never merge.

## Next steps
1. Open the PR with the body below.
2. Look at the file on a real phone, mainly for the photos (see Not verified).

## Checks
- tsc: not run. The branch has no TypeScript file, only one HTML file and this doc.
- `npm run check:mojibake`: clean. `scripts/prepush-check.mjs` does not exist here; by hand: PR body label lines exact, no SQL, no new entry-point script.
- CI per job: not seen, no PR exists yet.

## PR body (ready to paste)

## Summary
- Mockup E of the Meet Dancers page, direction **most-professional**: a calm talent directory (navy and teal on off-white, Inter, one consistent card).
- One new file, `docs/design/mockups/dancers-e.html`. Self-contained (inline CSS and JS, one Google Font link). No file under `src/` changes. Mockup only: do not merge as a feature.
- Fixes the two things the brief names: ONE role chip row (All / Dancers / DJs / Teachers / Organisers, with honest counts) plus a refine row (dance role, city) that narrows the same list instead of contradicting it; and no hero, so the first dancer row starts at 323px of 844.
- Uses only the 15 real dancers from the brief snapshot. Missing nationality, role, city or styles are omitted, never invented. DJs / Teachers / Organisers have nobody in the snapshot, so those chips show 0 and the empty state.
- Preview: this is a file under `docs/`, which the Vercel build does not serve, so there is no preview URL for it. Open the raw file from the branch on a phone, or locally.

## Tap table
| Button | Destination | prototype/OLD |
|---|---|---|
| Logo | home page | prototype |
| Search icon | opens a name search over this list (real site: site search) | prototype |
| Menu icon | site menu | prototype |
| Create a Profile (top, empty state, footer link) | create a profile (sign up) | prototype |
| Book a Photoshoot | videographers page | prototype |
| Chips All / Dancers / DJs / Teachers / Organisers | filter this list (works) | prototype |
| Dance role select, City select | narrow this list (works) | prototype |
| List / Grid toggle | switch layout (works) | prototype |
| Clear filters, Show everyone | reset every filter (works) | prototype |
| Any person card (15) | person page | prototype |

## Verified on real data
- Shapes surveyed: the 15 real dancers in the brief's read-only prod snapshot (2026-12-03): 4 with nationality / 11 without; 4 with a dance role (2 Follower, 1 Leader, 1 Lead and Follow) / 11 without; 4 with styles (2 to 5 each) / 11 with none; 1 with a since-year; 2 couple names with an ampersand; cities London 7 and Madrid 8. No new database query was made.
- Checks run: headless Chromium walk at 390x844, 360x640 and 1280x900: 15 cards with the real names, no JS errors, no sideways scroll, no element past the frame edge, every tap target 36px or taller, every tappable element carries data-goes; each chip, both selects, search, clear, list/grid toggle and both empty states exercised. `npm run check:mojibake` clean. File is pure ASCII.
- NOT verified: the real photos. The sandbox proxy blocks media.bachatacalendar.co.uk, so every card was seen with its coloured-initial fallback only; photo cropping (object-position centre 20%) and the couple photos are unchecked. Flag emoji and the Inter font were not seen on a real phone. tsc not run (the branch has no TypeScript file). No CI result seen from this session.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiBEf6NRrdK2DzwGdjT
