# Brief: fix(search, privacy, sign-in): review follow-ups
Brief-version: 2
Branch: claude/hunt-w3-nits-search
Lane: careful, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 10 files, 250 lines
Design: existing screens. No new look, no new control; only words and states that already exist elsewhere in the app.

## Goal
Close the review follow-ups below, so no screen says something wrong, hangs, or drops what was typed.

## What main lacks
- These follow-ups were noted in reviews and not fixed -- grep: the file and name given on each line

## Database (already live on prod; do not write SQL)
- No database change. A fix that needs one is listed in the PR body, not built.

## Files
searchRpc.ts
SearchOverlay.tsx
EnterResults.tsx
src/pages/Privacy.tsx
the sign-in code step in src/components/auth
hideSurnameDisabledReason and its callers
tests beside them

## What to build
Line numbers are from older heads. Check each item in current main first; if already fixed, say so and skip it. If a fix needs a new control, a changed layout, or a money or stored-data choice, do not build it: list it in the PR body.
1. searchRpc.ts here(): festival city is guessed from the city slug prefix and can double count.
2. Header search overlay (SearchOverlay.tsx, EnterResults.tsx) prints capped counts: use section_counts. EnterResults shows a total above 30 rows with no way to see the rest: make the words true.
3. src/pages/Privacy.tsx does not name ArcGIS or Photon. Name each only if the code really calls it, saying what is sent.
4. Sign-in code step: a 429 on verify and a lost reply after the code was used both read as a wrong code. Use true wording and keep the typed input.
5. hideSurnameDisabledReason: make `load` required, so a caller cannot forget it.

## Tests (each red on unfixed code first)
- One test for each behaviour fixed. Wording-only changes need the existing tests updated, no new file.

## Rules
- Never run `gh api`. Read files with git.
- Run your own tests, typecheck and the CI checks that fail most before the last push.
- Put a "Verified on real data" block with an honest "Not verified" in the PR body, from the repo PR template.
- Use HTML entities for punctuation in JSX.

## Six situations
- Signed out: same access rules as today on every screen touched.
- No signal: typed input stays; a read that times out shows the existing failure state.
- Reload or Back: Back guards must not lose typed input.
- Second save: a double tap or repeat sends one command.
- Account type: unchanged for every account type.
- Off or not loaded: a control whose data is not loaded is disabled or shows the existing loading state.
