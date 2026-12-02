# BRIEF: raffle winner copy trim 3 (dashboard safe line, door brightness line)

Brief-version: 2

Repo: Website. Branch: claude/raffle-win-copy-3. One PR. Rides the existing switch raffleWinCopyV2 (VITE_ENABLE_RAFFLE_WIN_COPY_V2, on main, default OFF).
Size: 3 files, 40 lines max.
Design: owner journey page https://claude.ai/artifact/3cp8oS1BPTCPEG2cLKsVnU (owner blanked these lines; blank "Now:" = remove). Owner "build this" 2026-12-02.
Worker rule: NEVER run `gh api`. Read this brief with `git fetch origin brief/raffle-win-copy-3 && git show FETCH_HEAD:docs/briefs/BRIEF-raffle-win-copy-3.md`.

## Files
- src/modules/dancer-app/screens/home/homeRaffleWin.tsx
- src/modules/dancer-app/screens/home/RaffleDoorView.tsx
- src/modules/dancer-app/screens/home/__tests__/goldenTicket.test.tsx

## What main lacks
- With raffleWinCopyV2 on, the dashboard still shows "Your code never runs out. Only the organiser can cancel it." and the door sheet still shows "Turn your screen brightness all the way up". -- grep: raffleWinCopyV2 in homeRaffleWin.tsx

## Behaviour when flags.raffleWinCopyV2 is ON
- homeRaffleWin.tsx (~line 142): do not render the `<p data-testid="gt-safe">` line. Import `flags` from '@/lib/featureFlags' (same as src/modules/raffle-win/screens/WonScreen.tsx).
- RaffleDoorView.tsx (~line 41, GoldenDoor): do not render the `<p>` with the Sun icon and "Turn your screen brightness all the way up". Drop the now-unused Sun import only if it is unused in the other branch of the file too (check line ~47-60), else keep it.
OFF = today's output byte for byte; existing assertions for OFF stay green.
Use HTML entities in JSX; no raw unicode punctuation.

## Tests
In goldenTicket.test.tsx add tests (flag-mocking pattern as in src/modules/raffle-win/__tests__/winPolish.test.tsx): v2 ON -> `gt-safe` absent and brightness text absent; v2 OFF -> both present. Existing tests at lines ~53, 67, 80, 183 must stay green unchanged (flag off by default there).

## Done when
`npm run test:unit -- src/modules/dancer-app src/modules/raffle-win`, typecheck, `npm run check:mojibake` green. PR body with the exact "Verified on real data" block and an honest "Not verified (flag off in prod, no browser walk yet)".
