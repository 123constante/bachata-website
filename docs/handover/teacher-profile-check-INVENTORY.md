# Teacher profile check: inventory (switch VITE_ENABLE_TEACHER_PROFILE_CHECK, off)

## Entries to the teacher area (`/account/t`, AREA_PATHS.teacher)
- `src/modules/areas/home/AreaRoutes.tsx` (body switch, `area === 'teacher'`): the one render point. Index route = TeacherAreaPage, `details` = TeacherProfilePage. The check wraps both when the switch is on.
- Links into it: `YourAreasPage.tsx`, `SwitcherSoonR4.tsx`, `areaStatus.ts`, `dancer-app/shell/profileSheet.tsx`, `organiser/flows/ItsLiveOffer.tsx` (all go to AREA_PATHS.teacher, so all land on the same AreaRoutes: covered by the one wrapper).
- `areas/shared/paths.ts` (DEFAULT_AREA_PATHS.teacher): path constants only.

## CityPicker users (`src/components/ui/city-picker.tsx`)
EditScreen.tsx:424, onboarding/steps.tsx:77, AdminOrganisersPage.tsx:196, AddOrganiser.tsx:61, join/AboutStep.tsx:103, teacher/finish/FinishYourPage.tsx:187, raffle-win/profile/CityStep.tsx:8, pages/Auth.tsx:895, pages/FinishProfile.tsx:224. None pass `anyCity`: unchanged (same query key, same RPC; covered by cityPickerAnyCity.test.tsx). Only the check passes `anyCity`.

## States of the new screen (TeacherProfileCheck.tsx)
| State | Handled | Where |
|---|---|---|
| loading | yes | TeacherAreaWithCheck, empty busy shell |
| new teacher (several missing) | yes | `isNew`, NEW_TEACHER_NOTE |
| existing teacher missing one field | yes | EXISTING_TEACHER_NOTE, ticks for filled fields |
| photo busy | yes | button `Uploading...`, grey |
| photo error | yes | PHOTO_ERROR + Message us, typed values kept |
| save error | yes | inline SAVE_ERROR, values kept, button usable |
| saved | yes | refetch + resetDancerGate, green note over the area |
| already complete | yes | children untouched |
| signed out | yes | AuthGuard wraps the whole body; completion status `signed_out` is not incomplete |

## GAPs
- GAP: AvatarUpload has no error callback and the brief forbids touching it. A failed upload is inferred (photo reports idle without ever handing back a url). A face-check refusal also shows the PHOTO_ERROR line next to AvatarUpload's own refusal text.
- GAP: `completion.status === 'error'` (check failed) fails open: the area shows, as everywhere else on the site.

Coverage: 9 states handled / 9 states found.
