# Hunt wave 3 layout: handover (2026-12-26)

hunt_w3_layout_r1_fixed

All five bugs are fixed and pushed on `claude/hunt-w3-layout` (PR #3738). Fix round 1 answers the one blocking finding in `docs/review/3738-r1.md`.

Next step: replace the body of PR #3738 with the one below, then review round 2.

## Fix round 1

- B102 at 320px: card text block side padding `px-1` to `px-0.5` (`src/pages/FestivalGridCard.tsx`).
- Browser check (Chromium, real `FestivalGridCard`, page grid classes, `src/index.css`, name "AB International Congress"). At 320px before: 64.41px of room, "International" breaks onto 2 lines. After: 69.03px, 1 line, with the computed font, Inter Variable and Arial. At 360 and 390: 1 line before and after. jsdom cannot measure width, so there is no unit test.
- Nits from the review were not changed.
- The full page could not be walked this round: the dev server's server-side data fetch fails in this sandbox.

Fix round 1 checks: `npm run typecheck`, knip, dancer-area isolation, mojibake and hook lint pass. `test:unit` (run in 3 shards): 17 failures in 5 files, the database contract tests and `integrityCouldNotRun` as before. `npm run lint`: 8 of 40 links fail, as before.

Failing locally and on `main` alike (first round): 8 of 40 lint links; 17 unit tests in 5 files (database contract tests and `integrityCouldNotRun`).

## PR body

Hunt wave 3 phone layout, breadcrumbs and language names (brief `docs/briefs/hunt-w3-layout.md`, sha 1fe3830). No database change.

## Bugs
- **B102 fixed.** The /festivals grid card now shows the count and button only; the sign-in explanation is the one already in the sign-in box. Count and button text are 11px and card side padding is 2px on phones, so "AB International Congress" no longer breaks mid-word at 320. Columns and gaps are unchanged. The full-width list look is unchanged.
- **B103 fixed.** The hub uses `languageLine`. `restore/DancerCards.tsx` already receives named values, so it is unchanged. Three assertions in `hubDancerFields.test.tsx` expected the raw code `fr` on screen (the bug itself); they now expect `French`, including the two `not` assertions.
- **B104 fixed.** The shared chip row moves its own `scrollLeft` to the selected chip. Other chip rows (venues area, day chips) were not checked.
- **B106 fixed.** `for-organisers` added to `siteIa.ts`; the page uses `buildBreadcrumbs`.
- **B107 fixed.** `min-w-0` on the flex wrappers in the directions sheet.

Not covered: a signed-in person with no dancer profile still gets the full set-up card inside a narrow festival card.

## INVENTORY.md
5 of 5 screens: /festivals, /people/:id, directory chip row, /for-organisers, venue directions sheet. No save or write path changed.

## Verified on real data
- Shapes surveyed: dancer languages stored as codes (20 values) and as names (135); 92 profiles with languages, 312 without; longest venue address 87 characters, 10 over 40.
- Checks run: tsc and typecheck 0 errors, test:unit, knip, dancer-area isolation, mojibake, lint (the same 8 links fail on main); each bug's new or extended test fails without its fix.
- NOT verified: signed-in states on real data; images (media host blocked from the sandbox).

## Phone QA
- Sizes checked: 390x844 and 320x844
- Walked: signed out on a local dev server with read-only production data: /festivals (going on, grid on), /people/julian-mr-m, /vendors, /venues, /for-organisers, /venue-entity/dance-station; no sideways spill on any.
- Review fix: the festival name was re-checked at 320, 360 and 390 with the real card component in a test page, not the full site.
- Not verified: the Vercel preview, a real phone, the directions sheet opened by tapping (its row was measured while closed), signed-in states.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiC23LuLXBCPDMSwhNw
