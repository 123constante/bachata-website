# Brief: the "Pick your new event" card exactly as drawn
Brief-version: 2
Branch: claude/raffle-after-win-look
Lane: careful. Repo 123constante/bachata-website. PR #3630 (keep it). Model: sonnet.
Never merge, approve or apply to production. Stop after the push and report.
Size: 2 files, 15 lines
Design: owner-approved drawing at commit 39853deb1 on origin/draw/raffle-job3-timeline (PickAgainCard: square 64px button, edge to edge).

## Goal
The live preview differs from the drawing: the card button is rounded and about 44px tall, and the card sits 12px inside the screen.

## What main lacks
- the drawn card button -- grep: Drawn edge to edge

## Files
- src/modules/dancer-app/screens/home/raffleNightCards.tsx

## What to build
In PickAgainCard only:
1. Button: class `go arr` (remove `da-tap`; dancer.css gives it radius 10px and cuts the 64px min-height). Keep a visible keyboard focus ring.
2. Section: `style={{ margin: '-12px -12px 16px' }}` with a short comment "Drawn edge to edge". The 16px keeps "Hi <name>" off the card.
Change nothing else. Run the after-win tests, tsc and lint on the file.

## Six situations
- Signed out: unchanged.
- No signal: unchanged.
- Reload or Back: unchanged.
- Second save: n/a because the button only navigates and saves nothing.
- Account type: unchanged, winner only.
- Off or not loaded: unchanged.
