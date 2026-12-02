# BRIEF: raffle winner copy trim 1b (public-photo line on the won screen)

Brief-version: 2

Repo: Website. Branch: claude/raffle-win-copy-1 (EXISTING, PR #2735 is open on it). Add ONE commit on top and push to the same branch. Do not open a new PR. Do not rebase or force-push.
Size: 3 files, 40 lines max. No new switch (rides raffleWinCopyV2, still off).
Design: owner journey page https://claude.ai/artifact/3cp8oS1BPTCPEG2cLKsVnU (screen 4 wording).
Owner click 2026-12-02: the winner must still be told that photo and first name are public. Join both in one line.
Worker rule: NEVER run `gh api`. Read this brief with `git fetch origin brief/raffle-win-copy-1b && git show FETCH_HEAD:docs/briefs/BRIEF-raffle-win-copy-1b.md`.
Start: `git fetch origin claude/raffle-win-copy-1 && git checkout -B claude/raffle-win-copy-1 origin/claude/raffle-win-copy-1`.

## Files
- src/modules/raffle-win/screens/WonScreen.tsx
- src/modules/raffle-win/__tests__/screens.test.tsx
- src/modules/raffle-win/__tests__/winPolish.test.tsx

## What main lacks
- With raffleWinCopyV2 on, the won screen on PR #2735 shows only the door line and no public photo and first-name notice. -- grep: also shown on the site

## Change
In WonScreen.tsx, the `v2` small-print `<p className="text-[12px] text-[#f7ecd9]/60">` text becomes exactly: `Your photo is how the venue recognises you at the door. Your photo and first name are also shown on the site.` One `<p>`, same style. Flag off stays byte-identical.
Tests: update the v2 assertions to that full string (still exactly once on the screen). In winPolish.test.tsx delete the assertion that `queryByText(/photo and first name are shown/)` is null (it now conflicts with the new line). Keep the other absence assertions (old "agree to your photo", stub, kicker). No other test edits.

## Done when
`npm run test:unit -- src/modules/raffle-win` and typecheck green. Add a short note to the PR #2735 body is NOT needed; put the "Verified on real data" and "Not verified (flag off in prod, no browser walk yet)" lines in the commit message.
