# BRIEF: Years dancing ladder W4d (remaining public printers use the one wording)

Brief-version: 1
Size: 5 files, 200 lines
Design: https://claude.ai/artifact/KtKEZrvxXCzF5CwPe53b6D (FROZEN mockup v7; text only, no layout change).
Repo: 123constante/bachata-website. Base: origin/main. One PR, new branch claude/years-dancing-w4d. Stop after the push and report. Never merge or approve. Behind flags.yearsLadder only; OFF = today byte-for-byte. HTML entities in JSX. Files over 2 KB: the safe-edit and safe-write scripts. Do NOT touch any dancer-app file (isolation check).

FIRST write docs/handover/years-dancing-w4d-INVENTORY.md (INVENTORY.md first, before building): every printer of years-dancing text outside the dancer-app module, file:line cited, GAPs listed, ending with a coverage count. Then build.

BUILD (flag ON prints via yearsDancingText / yearsDancingTextFromYears from the yearsDancing lib; OFF unchanged):
1. The person-page restore DancerCards Years dancing row (it prints String(page.experience.years)).
2. The public dancers list page and the people-list rows helper: wherever dance_started_year is turned into visible words (grep; if it is only passed through and never printed, say so in the inventory and leave it).
3. The profile dancerPublicProfile yearsDancing string (already flag-gated; confirm, fix gaps only).
4. Tests: a table test for each printer, years NOW, NOW-1, NOW-4, 1996, null, 1949, NOW+1, flag ON and OFF. Use new Date().getFullYear(), never a hard-coded year.
5. The years-dancing-formatter check script: DEBT may only shrink; remove entries only if the check still passes and the self-test passes; fix its stale DEBT comment (it wrongly says model.ts is not migrated yet; W4b did that, OFF branches still offend so entries stay until the flag is removed).
Also: the two dancer-app tests that hard-code 2027 are OUT OF SCOPE (dancer-app); list them under Left.

Run: npx vitest run on touched tests; the dancer-area-isolation check (0 violations); the years-dancing-formatter check and its --self-test; npx tsc --noEmit.

## Files
- src/modules/person-page/restore/DancerCards.tsx
- src/pages/Dancers.tsx
- app/lib/peopleListRows.ts
- scripts/check-years-dancing-formatter.mjs
- one new test under src/lib/__tests__/

## What main lacks
- the person-page restore card still prints its own years number -- src/modules/person-page/restore/DancerCards.tsx
