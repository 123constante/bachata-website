Branch: feat/flyer-inbox-w5
Size: 6 files, 180 lines
Brief-version: 2
Fix-of: #3967

# Flyer inbox W5: three screen gaps on the New event card (fix round on PR #3967)

This is a fix round on the EXISTING branch `feat/flyer-inbox-w5` (head 5e559b189) and its open PR #3967. Commit on that branch and push once. Do not create another branch and do not open another PR.

Design (frozen mockup, read only): branch `feat/flyer-inbox-draw`, folder `prototype/flyer-inbox/screens/flyer-inbox/`: `NewSituations.tsx` (case `who`), `Card.tsx` (`NewCard`). App files are in `src/modules/organiser/flyer-inbox/`.

## Fix 1: organiser and guest get their own screen
Today `NewEventCard.tsx` puts "Who is the organiser?" and the Guest section under Description. The drawing has them on a separate screen (case `who`):
- Top: "‹ Inbox" and "Bin" (no "1 of N", no flyer picture).
- Heading "New event", then the note "<event name>, <date>" (example "Winter Workshop, Sat 16 Jan"; use the app's short date words).
- "Who is the organiser?" list, then "Guest", then the bottom button: "Pick the organiser to go live" (disabled) until picked, then "Go live".

Flow:
- The New event card no longer shows the organiser list or the guest section.
- The card's "Go live" button keeps its "Still needed: ..." rules for name, date, how often, time and venue only.
- When the card is complete and an organiser or a guest answer is still needed, tapping "Go live" opens the new screen. It saves nothing. The new screen's "Go live" does the real save (`onLive`).
- When nothing is still needed (organiser matched from the flyer or already picked, no guest question open), "Go live" on the card saves directly. In that case show one line above the button, "Organiser: <name>." with a "Change" text button that opens the new screen. Guest names that need no answer are listed in the existing "Also saved from the flyer" style line.
- The organiser list loading and load-failed states move to the new screen with the list.
- Every typed value and pick stays in the draft when moving between the two screens, and after "‹ Inbox" and reopening. Which screen is showing need not survive a reload.

## Fix 2: the New event card header shows the event date
`CardPage.tsx` passes `shared: "Shared <day>"`. On the New event card only, the line under the name is the event date in the date box (example "Sat 16 Jan"), and it follows edits. When the date box is empty, keep "Shared <day>". Other cards unchanged.

## Fix 3: a refused save must be seen
On a refused or failed go live, the message renders above the button in the page body, and the open organiser list ("Search all organisers", 56 rows) pushes it off screen. On the New event card and the new screen, show the message inside the sticky bottom bar (`Bar` in `parts.tsx`), above the button, so it is on screen at 390x844 without scrolling. Do not move it for other cards.

Leave as is (decided by the owner): no price field, no crop strips, no "Check this" tags.

## What main lacks
- extends: a separate organiser and guest screen before go live -- grep: onLive in src/modules/organiser/flyer-inbox/NewEventCard.tsx (on feat/flyer-inbox-w5)

## Files
- `src/modules/organiser/flyer-inbox/NewEventCard.tsx`
- `src/modules/organiser/flyer-inbox/Card.tsx`
- `src/modules/organiser/flyer-inbox/CardPage.tsx`
- `src/modules/organiser/flyer-inbox/newEventPlan.ts` (only if the "still needed" words must be split)
- `src/modules/organiser/flyer-inbox/parts.tsx` (only if `Bar` must take the message)
- tests under `src/modules/organiser/flyer-inbox/__tests__/`

## Six situations
- Signed out: never reaches these screens (existing admin gate).
- No signal: nothing is sent by opening the new screen; a failed go live keeps everything typed and shows the message in the bar.
- Reload or Back: draft values and picks are kept.
- Second save: a double tap on either "Go live" saves once (existing `once('save')` guard; keep it).
- Account type: unchanged, admin only.
- Off or not loaded: organiser list not loaded or failed blocks go live, as today.

## Checklist
Done when:
- Tests cover: card "Go live" with no organiser opens the new screen and saves nothing; "Go live" there saves once; a matched organiser saves from the card; header date; refused save message is inside the bar. They fail without the change.
- Nothing spills sideways at 320 wide.
- `npm run test:unit`, lint, typecheck and every CI step that applies pass. Do not edit any allow-list.
- Push once to `feat/flyer-inbox-w5`; the last commit subject ends with [worker-done flyer-w5-fix1]. Add a short note of what changed to PR #3967. Never merge, approve or deploy. Never run `gh api`.
