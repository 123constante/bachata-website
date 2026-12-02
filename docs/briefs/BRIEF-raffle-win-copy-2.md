# BRIEF: raffle winner copy trim 2 (pick screen, photo step, lock sheet)

Brief-version: 2

Repo: Website. Branch: claude/raffle-win-copy-2. One PR. Rides the existing switch raffleWinCopyV2 (VITE_ENABLE_RAFFLE_WIN_COPY_V2, already on main, default OFF).
Size: 4 files, 120 lines max.
Design: owner journey page https://claude.ai/artifact/3cp8oS1BPTCPEG2cLKsVnU (owner blanked these lines; blank "Now:" = remove). Owner "build this" 2026-12-02.
Worker rule: NEVER run `gh api`. Read this brief with `git fetch origin brief/raffle-win-copy-2 && git show FETCH_HEAD:docs/briefs/BRIEF-raffle-win-copy-2.md`.

## Files
- src/modules/raffle-win/pick/PickScreen.tsx
- src/modules/raffle-win/profile/PhotoStep.tsx
- src/modules/raffle-win/screens/HonestySheet.tsx
- src/modules/raffle-win/__tests__/copyV2Pick.test.tsx (new)

## What main lacks
- No test or code path hides the pick-screen lock line, the pick/photo public-photo notes or the lock-sheet hint when the copy switch is on. -- grep: copyV2Pick

## Behaviour when flags.raffleWinCopyV2 is ON (any value of raffleWinFixes / raffleWinPolish)
- PickScreen.tsx: do not render the `<p>` with `{PICK_INTRO}` (line ~46) and do not render `data-testid="pick-photo-note"` (line ~48). Leave pickCopy.ts untouched.
- PhotoStep.tsx: do not render `data-testid="photo-door-note"` (line ~81).
- HonestySheet.tsx: do not render the `<p id="honesty-hint">` ("Once you lock it, only the organiser can change it.") and drop `aria-describedby="honesty-hint"` from the confirm button (a dangling id is an a11y bug). Keep the checkbox, the "Tick the box to confirm." nudge, the button and everything else exactly.
OFF = today's output byte for byte; existing tests stay unchanged and green.
Why removed: the public photo / first-name notice now lives once on the won screen (PR #2735); the lock warning is dropped everywhere (owner decision).
Use HTML entities in JSX; no raw unicode punctuation.

## Tests
New file copyV2Pick.test.tsx, flag-mocking pattern as in winFixesA.test.tsx / winPolish.test.tsx. With v2 ON (and raffleWinFixes both true and false): the four removed pieces are absent, the confirm button has no aria-describedby, the nudge text still shows when the box is unticked and confirm is attempted. With v2 OFF: the four pieces are present. No edits to existing tests.

## Done when
`npm run test:unit -- src/modules/raffle-win`, typecheck, `npm run check:mojibake` green. PR body with the exact "Verified on real data" block and an honest "Not verified (flag off in prod, no browser walk yet)".
