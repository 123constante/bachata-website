# BRIEF: raffle winner share screen subline (friends can enter too)

Brief-version: 2

Repo: Website. Branch: claude/raffle-win-copy-6. One PR. Rides the existing switch raffleWinCopyV2 (default OFF).
Size: 2 files, 40 lines max.
Design: owner journey page https://claude.ai/artifact/3cp8oS1BPTCPEG2cLKsVnU screen 8. Owner confirmed 2026-12-02 the line is true. Owner "build this" 2026-12-02.
Worker rule: NEVER run `gh api`. Read this brief with `git fetch origin brief/raffle-win-copy-6 && git show FETCH_HEAD:docs/briefs/BRIEF-raffle-win-copy-6.md`.

## Files
- src/modules/raffle-win/share/ShareStep.tsx
- src/modules/raffle-win/share/__tests__/shareStepV2.test.tsx

## What main lacks
- With raffleWinCopyV2 on, the share screen has no subline under the heading "You won! Show your friends". -- grep: share-friends-note

## Behaviour when flags.raffleWinCopyV2 is ON
In ShareStep.tsx, directly under the h1, add `<p data-testid="share-friends-note" className="text-[16px] text-[rgba(247,236,217,.68)]">Your friends can enter the next draw too.</p>` only when `v2` is true. Nothing else changes. OFF = today's output byte for byte (the old "Tell your friends..." subline stays for OFF).
Use HTML entities in JSX; no raw unicode punctuation.

## Tests
In shareStepV2.test.tsx: v2 ON -> the note text is present, directly after the h1; OFF -> share-friends-note absent. Update the existing ON test only if it breaks (it asserts the old "Tell your friends" is absent; that stays true).

## Done when
`npm run test:unit -- src/modules/raffle-win/share`, typecheck, `npm run check:mojibake` green. PR body with the exact "Verified on real data" block and an honest "Not verified (flag off in prod, no browser walk yet)".
