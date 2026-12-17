# Sign-up asks for a first name with a letter in it (P497)

Size: 5 files, 120 lines
Design: none (no layout change; one inline error line in the existing error style)
Model: sonnet

Branch: `claude/first-name-letter-signup` (one PR; do not merge).
Never run `gh api`.

Owner said (2026-12-17): "require a letter in dancer first name at every writer". Today sign-up
accepts "-" or "." as a first name.

## What main lacks
- changes: name steps refuse a first name with no letter -- grep: First name needs at least one letter

## Files
- `src/pages/Auth.tsx`
- `src/modules/dancer-app/screens/onboarding/steps.tsx`
- `src/modules/dancer-app/screens/onboarding/PosterSteps.tsx`
- `src/modules/dancer-app/screens/onboarding/neon/NeonAuthSteps.tsx`
- `tests/client/firstNameLetter.test.tsx` (new)

## Inventory first
Before building, write `INVENTORY.md` (not committed to main): every state of the first-name field
on the four screens, with file:line and any GAPs. End it with a coverage count, and put that count in
the handover.

## Build
- Rule: the trimmed first name contains a letter: `/\p{L}/u` (any language).
- Message, exact: `First name needs at least one letter.`
- Auth.tsx: the sign-up gate, the details "next" button and the field error. Empty keeps today's
  "First name is required."; non-empty with no letter shows the new message.
- The three name cards: an empty name keeps today's disabled button and reason. A non-empty name
  with no letter disables the button and shows the new message where each card shows its reason.
- What the person typed stays in the box. Change nothing else on these screens. No switch.

## Situations to test (each of the three cards, and Auth)
empty; "-"; "."; U+2014; "Jo"; a non-latin name; a name with spaces around it.
If an existing screen-check or unit test pins one of these screens, run it.
