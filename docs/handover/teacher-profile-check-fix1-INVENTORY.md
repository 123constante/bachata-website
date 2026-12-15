# Teacher profile check fix1: inventory (PR #3261, switch VITE_ENABLE_TEACHER_PROFILE_CHECK off)

Every completion status `useProfileCompletion` can return, and what the teacher area renders for it
after fix1. Cites are `src/modules/areas/teacherProfileCheck/TeacherProfileCheck.tsx` lines at this branch's head.

| Status | Before fix1 (c868e7a) | After fix1 | Where | Test |
|---|---|---|---|---|
| loading | empty busy shell | unchanged | :145 | (none new; trivially a div) |
| complete | area, untouched | unchanged | :169-178 | `complete: the area shows` |
| incomplete | form over blurred teaser | unchanged; after a save the area opens ONLY if the re-check is `complete` (:84), else the form stays with typed answers and the re-check line `finishScreenNotice(fresh, true)` (:85, :136) | :160-167 | `re-check still incomplete after save`, `re-check errors after save` |
| no_profile | **GAP (B2): the form showed; its save can never succeed** | no form: NO_PROFILE_TEXT + `Message us on WhatsApp` (NO_PROFILE_CONTACT_URL), same constants as profileCompletion.ts; area closed on this message only | :147-159 | `no_profile: no form ...` |
| error | area (fails open, as site-wide) | unchanged | :169 | `error: fails open` |
| signed_out | AuthGuard wraps; area if reached | unchanged | :169 | `signed_out: fails open` |

Form failure states (inside `incomplete`):

| Case | After fix1 | Where | Test |
|---|---|---|---|
| network error on save | SAVE_ERROR inline, answers kept, retry works | :135 | `save error: ...` |
| double tap | **was a GAP: two taps in one tick both saved** (state guard stale); now a ref guard, one save | :69 | `double tap saves once` |
| photo busy | `Uploading...`, grey | :133 | `photo busy` |
| photo error | PHOTO_ERROR + Message us, answers kept | :124 | `photo error keeps ...` |

City picker (N5): `src/components/ui/city-picker.tsx` not-found block shows `notFoundSlot` INSTEAD of the
Request / unavailable prompt when given; default callers (none pass the slot) unchanged. Tests in
`cityPickerAnyCity.test.tsx` (default and slot).

## Remaining GAPs (owner / later, not in this brief)
- N1: a single missing city or role still reads "One thing is missing. Add a photo..." (copy frozen).
- N3: switch on only after S1 other-cities is on, else the green note is false for off-city teachers.
- N4: photo error line also shows after a face-check refusal (AvatarUpload has no error callback).
- N7: Message us is a text link, mockup may mean a ghost button.

Coverage: 6 / 6 statuses rendered deliberately, 4 / 4 form failure cases tested; 2 GAPs closed (no_profile, double tap).
