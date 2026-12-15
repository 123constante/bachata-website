Branch: claude/teacher-profile-check-web
Size: 7 files, 480 lines
Brief-version: 2
Design: https://claude.ai/artifact/JirGu1s1YNv7GGZivuNEed (sections B and C: new teacher and existing teacher; frozen mockup, copy exact)

# Teacher onboarding S2b: the teacher profile check inside the teacher area (switch VITE_ENABLE_TEACHER_PROFILE_CHECK, off)

Repo 123constante/bachata-website. One PR as the bot, stop after the push and report. Read `AGENTS.md`/`CLAUDE.md` first. Depends on the admin RPC `search_cities_any_v1(p_query text, p_limit integer)` (brief BRIEF-search-cities-any-db, same feature): same return shape as `search_cities`; it is NOT in prod until that admin PR is applied, so mock it in tests; the switch stays OFF so nothing calls it in prod before then.

## Goal
A teacher (or someone opening the teacher area) with no first name, city, dance role or face photo cannot use the teacher area until those four are saved; after saving they appear on the Teachers page. Owner decisions (2026-12-15, do not re-open): no Skip; no redirect away from the area; teachers may pick ANY city (including switched-off cities); no city is switched on; photo + city = public at once, no review.

## What main lacks
- the check screen and the any-city search -- grep: VITE_ENABLE_TEACHER_PROFILE_CHECK, search_cities_any_v1

## Inventory (first step)
Before building, write `docs/handover/teacher-profile-check-INVENTORY.md`: every entry to the teacher area (`src/modules/areas/home/AreaRoutes.tsx` and each route/link into `area=teacher`), every place `CityPicker` (`src/components/ui/city-picker.tsx`) is used, and each state of the new screen (loading, new teacher, existing teacher missing one field, photo busy, photo error, save error, saved, already complete, signed out), file:line cited, GAPs listed, ending with a coverage count (states handled / states found).

## Do
1. Switch: `isTeacherProfileCheckOn()` = `import.meta.env.VITE_ENABLE_TEACHER_PROFILE_CHECK === 'true'` in a new file `src/modules/areas/teacherProfileCheck/flag.ts`. Add the name to `.env.example`. Switch OFF = every route, query and screen exactly as main today.
2. New component `TeacherProfileCheck` (same folder), rendered by `AreaRoutes.tsx` only for `area=teacher`, only when the switch is on, and only when the profile is incomplete (use `useProfileCompletion`). When complete: render the teacher area untouched. It sits INSIDE the area page (teaser of blurred area cards above, the form below): no redirect, no Skip. Do NOT mount `DancerProfileGate`/`Dancer4Flow` here.
3. Copy, exact. New teacher note: `Finish your profile first, then you can use your teacher area. Students find you on the Teachers page once it is done.` Existing teacher missing something: `One thing is missing. Add a photo to keep using your teacher area.` (fields already filled show a tick). Fields: First name; City (placeholder `Choose your city`); role chips `Leader` / `Follower` / `Both` (reuse `DanceRolePicker`); Photo button `+ Add a photo of your face` (reuse `AvatarUpload`). Button `Save and open my teacher area`: grey until all four are set; text `Uploading...` while the photo is busy.
4. City: add an optional prop `anyCity` to `CityPicker`. When true it calls `search_cities_any_v1` instead of `search_cities`; every other caller unchanged (same props, same query). The check passes `anyCity`. A city that is not in the list: show `Cannot find your city? Message us` (link to the same Message us route other screens use).
5. Save: `saveMyDancerProfile` (existing, `src/modules/dancer-app/api/useMyDancerEdit.ts`) with first name, city id, role, avatar. Never clear another field: send only what the existing save already sends. After success: `completion.refetch()` then `resetDancerGate(queryClient)` (useMyDancerEdit.ts:27) so nothing loops back to the check; the area opens and shows the green note `You are on the Teachers page. <City>, with your photo.`
6. Errors, typed input never lost: photo upload fails -> `The photo did not upload. Your other answers are kept. Try again.` plus ghost button `Cannot add a photo? Message us`; the typed name, city and role stay. Save fails -> an inline error under the button, all fields kept, button usable again. Leaving and returning mid-way: the check shows again next visit; tickets, site and dancer home stay open.
7. Signed out: unchanged (`AuthGuard`).

## Proof required in the PR
Tests with mocked RPCs: switch off = area renders exactly as before; incomplete = check shows and area content is not usable; each of the four fields missing blocks the button; complete = area shows, no check; photo error keeps typed values; save error keeps typed values; after save the check does not reappear (gate reset); `CityPicker` without `anyCity` still calls `search_cities`. A 390x844 screenshot of the new-teacher and the existing-teacher state with the switch on, compared to the mockup sections B and C.

## Files
`src/modules/areas/teacherProfileCheck/flag.ts`, `src/modules/areas/teacherProfileCheck/TeacherProfileCheck.tsx`, a test file next to it, `src/modules/areas/home/AreaRoutes.tsx`, `src/components/ui/city-picker.tsx`, `.env.example`, `docs/handover/teacher-profile-check-INVENTORY.md`. Do not touch any other file.

## Done when
- Everything above holds, `npx vitest run` on the new and touched tests passes, `npx tsc --noEmit -p .` has 0 errors. Push once. Never merge or approve. Stop after the push and report. Final commit subject ends with [worker-done <ticket>].
