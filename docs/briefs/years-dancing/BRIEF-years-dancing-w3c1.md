# BRIEF: Years dancing ladder W3c-1 (organiser wizard uses the ladder)

Brief-version: 1
Size: 5 files, 330 lines
Design: https://claude.ai/artifact/KtKEZrvxXCzF5CwPe53b6D (FROZEN mockup v7; ladder look unchanged).
Repo: 123constante/bachata-website. Base: origin/main. One PR, new branch claude/years-dancing-w3c1. Stop after the push and report. Never merge or approve. Behind flags.yearsLadder only; OFF = today byte-for-byte (typed year step). HTML entities in JSX. Files over 2 KB: scripts/safe-edit.py / safe-write.py.

FIRST write docs/handover/years-dancing-w3c1-INVENTORY.md (INVENTORY.md first, before building): every field, state and option of the wizard year step in the admin app, the current Website and the public page, file:line cited, GAPs listed, ending with a coverage count. Then build.

WHY a copy: organiser code may NOT import src/modules/dancer-app (isolation rule). So the ladder is COPIED, not imported.

BUILD:
1. NEW src/components/years/YearsLadder.tsx + YearsLadder.css: exact copy of src/modules/dancer-app/screens/edit/YearsLadder.tsx and .css (same props, same classes, same CSS values). Touch NO dancer-app file.
2. src/modules/organiser/wizard/stepKinds.tsx: add makeYearsLadderStep(key) using that copy and validStartYear from src/lib/yearsDancing. Starting diff to reuse: the .patch.md file in docs/handover whose name starts years-dancing-w3c (it is on branch claude/years-dancing-checklist history / main; apply it, then fix the issues below). Pass hideLabel (the wizard prints its own question).
3. src/modules/organiser/wizard/registry.tsx: `dance_started_year` entry uses the ladder step when flags.yearsLadder is ON; else the existing makeTextStep unchanged.
4. Test src/modules/organiser/wizard/__tests__/ProfileWizardYears.test.tsx (from the patch), plus: flag OFF still shows the textbox; failed save keeps the pick on screen and shows the error; stored junk year (1949, 2099, "abc") selects nothing and Continue is disabled; optional (not required) step: Skip works and sends nothing; test must use NOW (new Date().getFullYear()), never a hard-coded year.

FAILURE LIST (builder tests each): save error keeps picked value; double-tap Continue sends one save; Skip on a required step is not offered; saving an untouched stored year sends no command.

Run: npx vitest run on the new test + existing organiser wizard tests; node scripts/check-dancer-area-isolation.mjs (0 violations); node scripts/check-years-dancing-formatter.mjs; npx tsc --noEmit.

OUT OF SCOPE: printers (W4d), dancer-app dedupe.

## Files
- src/components/years/YearsLadder.tsx
- src/components/years/YearsLadder.css
- src/modules/organiser/wizard/stepKinds.tsx
- src/modules/organiser/wizard/registry.tsx
- src/modules/organiser/wizard/__tests__/ProfileWizardYears.test.tsx

## What main lacks
- the organiser wizard year step is a typed text box -- src/modules/organiser/wizard/registry.tsx
