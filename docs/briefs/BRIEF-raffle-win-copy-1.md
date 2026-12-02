# BRIEF: raffle winner page, copy trim 1 (gate + won screens)

Brief-version: 2

Repo: Website. Branch: claude/raffle-win-copy-1. One PR. New switch, OFF.
Size: 5 files, 150 lines max.
Owner: Ricky. Owner-approved wording (journey page https://claude.ai/artifact/3cp8oS1BPTCPEG2cLKsVnU, owner "build this" 2026-12-02).
Worker rule: NEVER run `gh api`. Read this brief with `git fetch origin brief/raffle-win-copy-1 && git show FETCH_HEAD:docs/briefs/BRIEF-raffle-win-copy-1.md`.

## Files
- src/lib/featureFlags.ts (add the switch)
- src/modules/raffle-win/screens/GateScreen.tsx
- src/modules/raffle-win/screens/WonScreen.tsx
- src/modules/raffle-win/__tests__/screens.test.tsx
- src/modules/raffle-win/__tests__/winPolish.test.tsx

## What main lacks
- The Gate and Won screens on main still show the kicker, the sign-in small print and the pick stub; no copy-trim switch exists in featureFlags.ts. -- grep: raffleWinCopyV2

Scope guard: do not touch e2e specs, Auth.tsx, PickScreen, PhotoStep, HonestySheet, ShareStep, any SQL or the WhatsApp message text (another session owns it).

## Switch
`raffleWinCopyV2: import.meta.env.VITE_ENABLE_RAFFLE_WIN_COPY_V2 === 'true'` in featureFlags.ts, with a one-line comment. Default OFF = today's screens byte-for-byte (all existing tests with the flag off must pass unchanged; the e2e spec relies on that).

## Behaviour when raffleWinCopyV2 is ON (applies on top of any raffleWinPolish / raffleWinFixes value)
GateScreen (both the polished and the non-polished variant):
- Ticket kicker "Free entry · one night" is not rendered (make the kicker optional on `Ticket`; only hide it when the flag is on).
- Remove the paragraph "Sign in to claim it. Keep this link private." / "Sign in to claim it. This link works until an organiser cancels it, so keep it private."
- Keep everything else (ticket, button, "Why sign in?" details, the amber "first account keeps the prize" box in the non-polished variant).
WonScreen:
- Remove the "your pick goes here" stub: make `stub` optional on `Ticket` and render no dashed footer when it is absent.
- Remove the polish line "Your photo is how the venue recognises you at the door." from its old position.
- Replace the small print under the button (both variants) with ONE line, same position and style as today's `text-[12px]` line: `Your photo is how the venue recognises you at the door.`
- Keep the "You are signed in, so no WhatsApp needed." pill logic as is.
Use HTML entities for punctuation in JSX (&rsquo; etc.), never raw unicode.

## Tests
Add to screens.test.tsx and winPolish.test.tsx (flag-mocking pattern already in those files): with the flag ON, assert the kicker, the "Sign in to claim it..." line, "your pick goes here" and the old small print are absent, and the one new line appears exactly once on the Won screen. With the flag OFF, existing assertions stay. No other test edits.

## Done when
`npm run test:unit -- src/modules/raffle-win`, `npm run lint`, typecheck green. PR body from ~/.claude/docs/pr-body-template.md style: include a "Verified on real data" block with an honest "Not verified: flag off in prod, no browser walk yet (owner walk follows before enabling)".
