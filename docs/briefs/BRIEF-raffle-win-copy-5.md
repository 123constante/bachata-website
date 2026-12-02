# BRIEF: raffle winner share screen (WhatsApp first, bigger poster)

Brief-version: 2

Repo: Website. Branch: claude/raffle-win-copy-5. One PR. Rides the existing switch raffleWinCopyV2 (VITE_ENABLE_RAFFLE_WIN_COPY_V2, on main, default OFF).
Size: 3 files, 220 lines max.
Design: owner journey page https://claude.ai/artifact/3cp8oS1BPTCPEG2cLKsVnU screen 8 (owner-edited). Owner "build this" 2026-12-02.
Worker rule: NEVER run `gh api`. Read this brief with `git fetch origin brief/raffle-win-copy-5 && git show FETCH_HEAD:docs/briefs/BRIEF-raffle-win-copy-5.md`.

## Files
- src/modules/raffle-win/share/ShareStep.tsx
- src/modules/raffle-win/share/__tests__/ShareStep.test.tsx
- src/modules/raffle-win/share/__tests__/shareStepV2.test.tsx (new)

## What main lacks
- No "Send on WhatsApp" button on the winner share screen, poster is only 232px wide, QR button is the big primary button, heading says "Share your win". -- grep: share-whatsapp

## Behaviour when flags.raffleWinCopyV2 is ON
`flags` is already imported in ShareStep.tsx. Branch on `flags.raffleWinCopyV2` BEFORE the existing `fixes` branches; OFF = today's output byte for byte (both raffleWinFixes on and off paths).
V2 screen, top to bottom:
- kicker: check icon + "Night confirmed" (unchanged)
- h1: "You won! Show your friends"
- NO subline (the old "Tell your friends..." line is removed; do not add any other sentence)
- poster canvas: same canvas, wider: `w-[272px]` (was 232px), same aspect, same "Drawing your poster" status line
- note (always, not only with fixes): "Your QR is saved in your dashboard and emailed to you."
- failure line unchanged when share fails: "Couldn&rsquo;t share. Try Save image." (data-testid share-failed, role alert; shown in v2 regardless of raffleWinFixes)
- footer buttons in this order:
  1. "Send on WhatsApp": an `<a>` styled like the other big buttons, green `bg-[#25D366] text-[#0b2e13]`, `href` = `https://wa.me/?text=` + encodeURIComponent(text), where text is `I won a free night at ${night.title}! https://${link}`. Strip any leading scheme from `link` before prefixing so it is never `https://https://`. `target="_blank" rel="noopener noreferrer"`. Always enabled (does not need the poster). data-testid="share-whatsapp". Clicking it does not call onDone.
  2. "Share" outline button (same behaviour as today: share poster file, onDone on 'shared')
  3. "Save image" quiet link (same as today)
  4. "Show my QR" quiet underlined link, LAST, calls onDone, data-testid="share-show-qr" (same testid as today)
Use HTML entities in JSX; no raw unicode punctuation.

## Tests
- Extend ShareStep.test.tsx only if an existing assertion needs the flag mock; existing assertions stay green unchanged.
- New shareStepV2.test.tsx (flag-mock pattern as in shareStepFixes.test.tsx, mocking raffleWinCopyV2): v2 ON -> button order is exactly [Send on WhatsApp, Share, Save image, Show my QR], h1 text, QR note present, old "Share your win" and "Skip, show my QR" absent, WhatsApp href starts with https://wa.me/?text= and decodes to the text above with no double scheme, click on it does not call onDone, Show my QR calls onDone, failed share shows share-failed. v2 OFF -> old labels as today.
Do NOT edit tests/e2e/raffle-v3-walk.spec.ts (runs flag off).

## Done when
`npm run test:unit -- src/modules/raffle-win`, typecheck, `npm run check:mojibake` green. PR body with the exact "Verified on real data" block and an honest "Not verified (flag off in prod, no browser walk yet, WhatsApp link not opened on a phone)".
