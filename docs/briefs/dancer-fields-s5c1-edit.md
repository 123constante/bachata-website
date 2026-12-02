Branch: claude/dancer-fields-s5c1-edit
Size: 5 files, 300 lines
Brief-version: 2

## What main lacks
- extends: the dancer's own edit screen sends only `achievements` (text[]); prod RPCs already accept and return `achievements_dated` ([{text, year|null}], max 4, text 1..80, year null or 1950..current year+1; bad year = 22023 invalid_achievement_year, DETAIL = 0-based item index) since admin#2724 (applied 2026-12-02). -- grep: achievements: strings(data.achievements)

## Files
- src/modules/dancer-app/api/types.ts
- src/modules/dancer-app/api/rpc.ts
- src/modules/dancer-app/screens/me/model.ts
- src/modules/dancer-app/screens/edit/EditScreen.tsx
- tests/client/dancerAppMeEditModel.test.ts

## Goal
Dancer fields S5c part 1: a year box per achievement in the edit screen (design: owner mockup M1 list rows, plain light look, one small number box beside each achievement text; canvas https://claude.ai/artifact/HuZq8dc1RKUwbstWvj42wd). Switch: new `src/modules/dancer-app/screens/edit/achievementYearsFlag.ts` exporting `achievementYearsFlag = { on: import.meta.env.VITE_ENABLE_DANCER_ACHIEVEMENT_YEARS === 'true' }` (same pattern as public-page/dancerPageFieldsFlag.ts; OFF by default). Count that file as the 6th file.

## Checklist
1. types.ts + rpc.ts `parseMyDancerEdit`: add `achievements_dated: {text: string; year: number|null}[]` (never null; drop items with blank text; year only if integer, else null; keep max 4).
2. model.ts draft: add `achievementsDated` copied from the server value. When the server list is empty but legacy `achievements` has items, seed the draft from the legacy texts with year null.
3. EditScreen.tsx: flag OFF = today's screen exactly (ChipListInput, `achievements` key). Flag ON = a list of up to 4 rows, each a text input (max 80) plus a year input (inputMode numeric, 4 digits, placeholder "Year", optional), add/remove row. Tap targets explicit px (>=44px), not rem. Copy: label "Achievements", hint "Add the year if you remember it."
4. Save (flag ON only): send `achievements_dated` and NOT `achievements`; send only when changed (untouched save sends nothing). Client check before send: year empty or whole number 1950..current year+1, else inline error under that row; map server invalid_achievement_year (DETAIL index) to the same row error. Typed input is never lost on any error.
5. Tests (names say what they hold): flag off sends legacy key; flag on sends dated; untouched sends nothing; year 1949 / 1950 / now+1 / now+2; blank year -> null; 5th row refused; server error keeps typed rows; legacy-only seed.
6. Run `npm run test:unit` on touched tests, `npm run lint`, `npm run check:bundle-budget`.

## Verified on real data (PR body)
Shapes: prod 6 dancers have achievements, 0 had dated before the move; now all 6 moved with year null; edit screen must show them with an empty year box. Not verified: browser walk 390x844 (owner-click walk before release; switch off).

## Rules
Push once. One PR. Bot-authored PR. Stopping rule: one independent review, one fix round. Do not touch public page, hub or template readers (part 2).
