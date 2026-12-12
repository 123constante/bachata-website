# BRIEF organiser lower 7: match the mockup (PR #3041, screenshot comparison)

Size: 5 source files, 80 lines plus tests.
Brief-version: 2
Branch: `claude/organiser-lower-ticket-wall` (same branch, same PR #3041; fetch and rebase first; do NOT open a new PR). No switch: look-only. Mockup FROZEN: `docs/design/organiser-lower-fable/lower-fable.html.md` CSS wins. HTML entities in JSX; explicit px. Files over 2 KB: edit via scripts/safe-edit.py.

## Inventory first (before any code)
Write `INVENTORY.md` in the scratchpad (not committed): per fix, the mockup line next to the live file:line. End with `coverage: covered N of M, GAP K`. A GAP you cannot close: STOP and say so.

## What main lacks
- extends: built ticket wall differs from the frozen mockup in seven places (screenshot comparison 2026-12-12). -- src/modules/profile/NightsCard.tsx

## Fixes (all required, each with a test where a test can see it)
1. Numbers in the serif text must be lining figures (the gold stub "13" currently drops into "DEC"): put `fontVariantNumeric: 'lining-nums'` on the upcoming and past `<section>`s in `src/pages/OrganiserProfile.tsx` (it inherits). If any ticket or stub element resets `font` shorthand, set it there too. Keep the Cormorant serif.
2. `src/modules/profile/nightsCardModel.ts`: chip is filled gold only when the night is under 7 days away (`diff < 7`); 7 days ("next week") is outlined.
3. Same file: a night that is still in the upcoming list but whose calendar date is yesterday (party still running after midnight, `diff === -1`) shows a filled "Tonight" chip instead of no chip. Other chips unchanged. Past stubs and past lists must not gain a chip (check the callers).
4. `src/modules/profile/PastHighlights.tsx`: past stubs get the torn right edge, mockup `.sb`: `border-right:0; border-radius:10px 0 0 10px; mask: radial-gradient(circle 4px at 100% 50%,transparent 97%,#000) 0 0/100% 10.57px repeat-y` (plus `WebkitMask`).
5. `NightsCard.tsx` series stack wrapper: `marginBottom: 17` (now 9).
6. `OrganiserProfile.tsx`: between the upcoming and past sections, replace the flat bottom border with the mockup `.rule` (1px, margin-top 16px, `linear-gradient(90deg,rgba(231,190,110,0),rgba(231,190,110,.35),rgba(231,190,110,0))`). Do not change the feed-error section borders.
7. `NightsCard.tsx`: "See dates" and "View event" end with a text `&rsaquo;` close to the words, not the `ChevronRight` icon (mockup line ~146).
8. `src/modules/profile/organiserEmptyState.ts`: `NO_DATES_ANNOUNCED` = `'No dates announced'` (mockup wording, no "yet"). Update the tests that match the old words.

## Files
`src/modules/profile/{NightsCard,nightsCardModel,PastHighlights,organiserEmptyState}`, `src/pages/OrganiserProfile.tsx`, their tests. More than 5 source files or 400 lines: STOP.

## Done
tsc 0 errors in touched files; `npm run test:unit -- src/pages src/modules/profile` green; mojibake clean; push; handover `docs/handover/organiser-lower-7-fixes.md` with TAP TABLE (button | destination | prototype/OLD) and honest Verified / Not verified. Do NOT open a PR. Last commit subject must end with the done marker from the ticket.
