# Handover: Mockup B, Meet Dancers (bold-different)

Ticket dt_3b7afda175ce. Brief: `brief/mockup-dancers-b` `docs/briefs/mockup-dancers-b.md` (blob da2155433b299e4bef1450975660c64e2460e0a3).

## Done
- `docs/design/mockups/dancers-b.html`: one self-contained mockup, inline CSS and JS, one Google Font link (Anton). Poster / colour-blocking style: coral, cobalt, lime, pink and mint on paper. No dark navy, no gold.
- 15 real dancers embedded as a JS array (`#mockup-dancers-data`). Missing nationality, role, city and styles are omitted.
- KEEP-LIST: header with logo, search, menu; title Meet Dancers; chips All / Dancers / DJs / Teachers / Organisers; Create a Profile; Book a Photoshoot; photo, name and flag on each card.
- One chip row. A "Dances as" refine strip (Any / Leads / Follows) appears only under Dancers, so there are never two rows that disagree.
- Empty state for DJs, Teachers and Organisers (none in the snapshot) with Create a Profile and Show everyone.
- Every tap carries `data-goes`; cards use `href="#"` and `data-goes="person page"`. A tap shows a small "Prototype: goes to ..." note instead of jumping.
- No file under `src/` changed.

## PR
- PR #2804, opened by the bot from the first push, titled "Mockup B: Meet Dancers (bold-different)".
- **PR description NOT set by this session.** `gh pr edit` is refused here (GraphQL blocked) and the dispatch forbids `gh api`. The body below passed both checkers locally (`check-pr-real-data-verified.mjs` exit 0, `check-pr-phone-qa.mjs` exit 0: no UI path, section not required). Next step for the orchestrator: paste it as the PR #2804 description, replacing the bot stub.
- Checks per job: not read (no GitHub API in this session).
- Preview URL: none for this file. It lives under `docs/`, which the Vercel build does not serve.

## Verified
- Headless Chromium walk at 390x844: 15 cards; document and frame scrollWidth 390 (no sideways scroll); first card row spans y 318 to 524 (visible without scrolling); every chip; Leads = Lucas, Ricky; Follows = Gatica, Thayna, Ricky; empty state and its reset; card tap note; no page errors; no tap target under 36px.
- `npm run check:mojibake` clean; the file is pure ASCII.
- tsc run on the tree of this commit (handover aside): `npx tsc --noEmit -p .` exit 0, 0 errors in branch files (the branch has no TypeScript).

## Not verified
- Real photos: the sandbox proxy blocks media.bachatacalendar.co.uk, so only the coloured initial fallbacks were seen. Photo crop (set to `center 20%`) and loading are unchecked.
- Not opened on a real phone; flag emoji rendering on a device unchecked.
- PR checks and the PR description (see above).
- `scripts/prepush-check.mjs` does not exist here; hand check: no SQL, no new entry-point script, PR body labels exact per the two checkers.

## Proposed PR description (paste as is)

Mockup B of the Meet Dancers page in the **bold-different** direction (poster / colour blocking: coral, cobalt, lime on paper; no dark navy, no gold). One self-contained file, `docs/design/mockups/dancers-b.html`. No file under `src/` changed. Mockup only: do not merge as app code.

Preview: the file is under `docs/`, which the Vercel build does not serve, so there is no preview URL for it. Open the raw file from the branch on a phone, or see the handover `docs/handover-mockup-dancers-b.md`.

Prototype checklist
- [x] Opens at 390px with no sideways scroll (document and frame scrollWidth both 390)
- [x] All 15 real dancers show with real names; photos point at the real media URLs
- [x] First dancer row visible without scrolling at 844px (first card spans y 318 to 524)
- [x] Filter chips work and an empty state exists (DJs / Teachers / Organisers)
- [x] Create a Profile and Book a Photoshoot are present
- [x] Bold-different style

Tap table (button | destination | prototype/OLD)
- Logo | home page | prototype
- Search icon | site search | prototype
- Menu icon | site menu | prototype
- Create a Profile | create profile flow | prototype
- Book a Photoshoot | photoshoot booking | prototype
- Chips All / Dancers / DJs / Teachers / Organisers | filter cards in place (works) | prototype
- Refine Any / Leads / Follows (shown only under Dancers) | filter in place (works) | prototype
- Dancer card x15 | person page | prototype
- Empty state Create a Profile | create profile flow | prototype
- Empty state Show everyone | resets to All (works) | prototype

## Verified on real data
- Shapes surveyed: the brief's read-only prod snapshot of 2026-12-03 (15 people): nationality present 4 / missing 11; dance role present 4 (Follower 2, Leader 1, Lead and Follow 1) / missing 11; styles present 4 (2 to 5 each) / empty 11; city present 15; two-person names 2; longest name 13 characters. No new database query was run.
- Checks run: headless Chromium walk at 390x844 (15 cards, no horizontal scroll, every chip, refine Leads = Lucas, Ricky and Follows = Gatica, Thayna, Ricky, empty state and its reset, card tap toast, no page errors, no tap target under 36px); npm run check:mojibake clean; file is pure ASCII; npx tsc --noEmit -p . exit 0.
- NOT verified: the real photos. The sandbox proxy blocks media.bachatacalendar.co.uk, so the walk saw only the coloured initial fallbacks; photo crop and loading are unchecked. Not opened on a real phone. Flag emoji rendering on a real device unchecked. PR checks not read (no GitHub API in this session).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiB9XXMNRLKG76TJfvv
