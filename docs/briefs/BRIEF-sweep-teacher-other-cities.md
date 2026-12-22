# BRIEF: sweep the switch VITE_ENABLE_TEACHER_OTHER_CITIES (P471)

Brief-version: 2
Size: 7 files, 120 lines
Design: none (the live behaviour must not change)
Lane: normal. Branch: claude/sweep-teacher-other-cities. Sweep is due 2026-12-22.

## Goal
The switch has been ON in production since 2026-12-15. Delete the switch and its OFF paths. What a visitor sees must be byte-for-byte what it is today with the switch ON.

## Build
1. `src/lib/featureFlags.ts`: remove the `teacherOtherCities` entry and its comment.
2. `scripts/flag-expiry.json`: remove the `teacherOtherCities` line.
3. `.env.example`: remove the `VITE_ENABLE_TEACHER_OTHER_CITIES` line.
4. `src/modules/teachers-directory/otherCities.ts`: remove `isTeacherOtherCitiesOn` and the "Switch OFF" wording in comments.
5. `src/pages/Teachers.tsx`: drop the switch from every condition (keep the London-list condition); fix comments.
6. `app/lib/peopleListRows.trade.ts` and anything else `git grep -in "teacherOtherCities\|TEACHER_OTHER_CITIES\|isTeacherOtherCitiesOn"` finds outside `docs/`: keep the ON path only.
7. `src/pages/__tests__/TeachersOtherCities.test.tsx`: remove the switch-off cases and the flag set/restore; keep every switch-on case.

## Do not
Change copy, layout, queries or RPC names. Do not touch Vercel env. Do not touch other switches.

## Definition of done
The grep in step 6 returns nothing outside `docs/`; `node scripts/check-flag-expiry.mjs` exits 0; the Teachers tests pass; `npm run build` passes; tsc 0 errors in touched files. Handover: docs/handover/sweep-teacher-other-cities.md (what you ran, what you did not).

## What main lacks
- origin/main still has the `teacherOtherCities` flag (`src/lib/featureFlags.ts`), its row in `scripts/flag-expiry.json` (date 2026-12-22) and the switch-off paths. -- grep: teacherOtherCities

## Files
- src/lib/featureFlags.ts
- scripts/flag-expiry.json
- .env.example
- src/modules/teachers-directory/otherCities.ts
- src/pages/Teachers.tsx
- app/lib/peopleListRows.trade.ts
- src/pages/__tests__/TeachersOtherCities.test.tsx
