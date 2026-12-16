# years-dancing W3c-1 INVENTORY (organiser wizard year step)

Line numbers are on this branch after the build.

## Wizard year step, flag OFF (today, unchanged)
- Entry `dance_started_year`: question "What year did you start dancing?", reads `dance_started_year` (`src/modules/organiser/wizard/registry.tsx:145`).
- Typed step: label "Year you started", numeric keypad, placeholder 2018, max 4 chars, `toValue` Number (`registry.tsx:124-127`).
- Check `checkYear`: 4 digits, 1950..now, else "Enter a year from 1950 to <now>." (`registry.tsx:51-56`).
- Required: Continue disabled until filled, no Skip. Optional: blank shows "Skip for now" (`stepKinds.tsx` `StepFooter`, ~79-86).
- Save: `answer()` in `ProfileWizard.tsx:~150`; an unchanged answer sends nothing (`wizardApi.ts:44` `sameAnswer`); failed save keeps the step and shows `StepError`.

## Wizard year step, flag ON (this PR)
- `YEAR_STEP` picks the ladder when `flags.yearsLadder` is on at render time (`registry.tsx:127`).
- `makeYearsLadderStep` (`stepKinds.tsx:191-205`): local pick state seeded by `validStartYear(value)`; ladder with `hideLabel` (wizard prints the question), `scrollToSelected`, `disabled={saving}`; Hint, StepError, StepFooter (blank = no pick).
- Continue sends the start year number (same field, same writer as the typed step).
- Copy of the ladder: `src/components/years/YearsLadder.tsx` / `.css` (props, classes, CSS identical to the dancer-app edit screen; only the doc comment differs).

## Dancer-app ladder (source of the copy)
- Rows, roving tabindex, arrow keys, re-tap keeps pick, "Your profile shows" line, error line: `src/modules/dancer-app/screens/edit/YearsLadder.tsx:44-105`.
- Stored value outside 1950..now selects nothing (`rowForStartYear`, `src/lib/yearsDancing.ts:65`).

## Public page
- Prints the one wording via `yearsDancingText` (`src/components/profile/DancerProfileGrid.tsx`); out of scope here (W4).

## GAPs
- GAP-1: pre-existing `check-years-dancing-formatter` failure at `dancer-app/screens/edit/EditScreen.tsx:464` (`currentYear - dance_started_year`) on main; not touched (brief: no dancer-app file).
- GAP-2: admin-app wizard not readable from this clone; admin side not inventoried.
- GAP-3: not browser-walked at 390x844.

Coverage: 12 of 12 listed wizard-year-step items built or covered by a test; 3 GAPs.
