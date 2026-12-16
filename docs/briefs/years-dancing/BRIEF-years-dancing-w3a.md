# BRIEF: Years dancing ladder W3a (fix PR #3323: dancer onboarding only; organiser wizard split out)

Brief-version: 1
Size: 5 files, 200 lines (NeonSteps.tsx, YearsLadder.tsx, YearsLadder.css, one test file, handover; the 3 organiser files are only restored to main)
Design: https://claude.ai/artifact/KtKEZrvxXCzF5CwPe53b6D (FROZEN mockup v7; ladder on the Neon onboarding screen).
Repo: 123constante/bachata-website. Work on the EXISTING branch claude/years-dancing-w3 (PR #3323 stays open; push to it, no new PR). First `git fetch` and rebase it onto origin/main (W4b and W4 are merged; the formatter guard flagging EditScreen.tsx:464 only comes from being behind). Stop after the push and report. Never merge or approve. Behind flags.yearsLadder only; OFF = today byte-for-byte. HTML entities in JSX. Files over 2 KB: scripts/safe-edit.py / safe-write.py.

FIRST update docs/handover/years-dancing-w3-INVENTORY.md (every field, state and option the onboarding years step meets, file:line cited, GAPs listed, ending with a coverage count) BEFORE building.

Independent review of head 4408ed899 said FAIL. Fix exactly these:

1. SPLIT. CI `dancer-area-isolation` is red because this PR touches organiser files. Restore these to origin/main (git checkout origin/main -- <path>) so the PR changes only src/modules/dancer-app/** and docs: src/modules/organiser/wizard/registry.tsx, src/modules/organiser/wizard/stepKinds.tsx, src/modules/organiser/wizard/__tests__/ProfileWizardYears.test.tsx. Save the removed organiser diff to docs/handover/years-dancing-w3c-organiser-wizard.patch.md (fenced diff) so W3c can reuse it. Run `node scripts/check-dancer-area-isolation.mjs` (base origin/main): 0 violations.
2. MAJOR NeonSteps.tsx YearsNeon: the full 77-row ladder sits inside `.neon-body` (absolute, no overflow; NeonFrame.tsx:30; `.neon` is 844 tall, overflow hidden), so Continue is unreachable. Put the ladder in its own inner scroll box (fixed max-height, overflow-y auto, touch scrolling) and keep Head and Foot visible. At 390x844 the Continue button must be on screen with a year picked and with none picked.
3. MAJOR contrast: YearsLadder.css `.yl-lbl` (#141414) and `.yl-hint` (#5a5446) are invisible on Neon bg #0b0614, and the question text duplicates the Head title. Add an optional prop to YearsLadder (e.g. `hideLabel`) that omits the label and hint paragraphs; YearsNeon uses it. Light-bg callers unchanged (they must render identically).
4. Minor: no duplicate headings in onboarding.
5. Tests (inside dancer-app, flag ON and OFF): failed save keeps the picked year (onboarding); a junk stored year (0, 1949, 2027) on resume does not crash and shows nothing selected; optional-step skip leaves year null; flag-OFF case renders the old bands. Existing tests stay green.
6. Update docs/handover/years-dancing-w3.md: this PR is dancer onboarding only; organiser wizard = W3c (patch saved); list what was fixed and what is Left. Run the checks that apply (check-years-dancing-formatter, tsc, vitest on the touched test files).

OUT OF SCOPE: organiser wizard (W3c), non-dancer-app printers (W4d).

## Files
- src/modules/dancer-app/screens/onboarding/** (NeonSteps, OnboardingV3, optional, stepsV3, modelV3 and tests)
- src/modules/dancer-app/screens/edit/YearsLadder.tsx and .css (hideLabel only)
- docs/handover/years-dancing-w3*.md

## What main lacks
- the dancer onboarding years step still shows the 5 bands, not the ladder -- src/modules/dancer-app/screens/onboarding/neon/NeonSteps.tsx
