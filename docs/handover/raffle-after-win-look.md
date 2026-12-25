# Raffle after-win screens, drawn look: handover (2026-12-25)

Branch: claude/raffle-after-win-look. PR #3630. Code head: 9b18301.

## Done
- Brief raffle-pick-card v2: PickAgainCard button is `go arr` (no da-tap), section margin -12px -12px 16px.
- Added beyond the brief's two lines: white inset focus ring on that button (the app ring, rgb 255 194 184, barely shows on cream).
- Measured on /app at 390 and 320, gave-back and cancelled: card left 0 and full width, button 64px, radius 0, scrollWidth = viewport.

## Gates
- tsc run on 9b18301: 0 errors. eslint on raffleNightCards.tsx: clean.
- vitest dancer-app home: 521 passed. knip, mojibake, dancer-area isolation: pass.
- test:unit (run on the first card commit, before the focus ring): 17 failed, 43178 passed, 5 files (eventViewCompat, integrityCouldNotRun, latestEvents, occurrenceProgram, publicEventPageLineup). The earlier handover recorded 17 failures in 5 files on clean origin/main; not re-run on main here.

## Left
- The PR body on #3630 was not edited (plain git only). Paste the one below.
- Preview URL not looked up. CI results not read.
- raffleNightCards.css is still imported but unused; a later tidy can delete it.

## PR body (paste as is)

## Summary
- "I can't come" and "Pick again" screens in the approved Timeline look. A lost reply now says "We could not check if that saved."
- The pick-again card is as drawn: edge to edge, square 64px button. Its focus ring is now white and inside the button.
- The already_in dialog fix moved to its own PR.

## Verified on real data
- Shapes surveyed: raffle_wins counts by state, night and pick-again link (read-only, first worker on this PR): contacted without night 205, cancelled 48, no_show 28, released 18, locked 16, attended 2.
- Checks run: vitest dancer-app home 521 passed, tsc 0 errors, eslint on the card file, knip, mojibake, dancer-area isolation; 17 unit failures in 5 files, the same count and file count as recorded for clean main.
- NOT verified: no signed-in walk against production data; raffle_my_wins_v1 replies were mocked.

## Phone QA
- Sizes checked: 390x844 and 320x844, local dev server with a mocked backend.
- Walked: pick-again card after giving back and after cancel on /app; button 64px, square, full width; keyboard focus; no sideways spill.
- Not verified: real phone, Vercel preview, checked-in and already-used screens in the browser.

Preview: not looked up (api.vercel.com is blocked by this session's network settings).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiEW2A4UYMiZM9Fkzxv
