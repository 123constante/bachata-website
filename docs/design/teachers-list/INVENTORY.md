# Teachers list: where each prop and state of the drawn screen comes from

Screen: `src/modules/teachers-directory/TeachersScreen.tsx`. Wiring: `src/pages/Teachers.tsx`
(loader: `teachersList.ts`).

| Prop | Real source |
|---|---|
| `state` | derived: `loading` until the city view and list are in; `failed` when the list (or a non-London city lookup) fails; `notlive` when the URL city is off or unknown; `empty` when an on city has 0 rows; else `ok` |
| `city` | `resolveTeachersCity` over `cities` with `is_active` (London until known) |
| `requestedCity` | the off city's name from `cities`, or "that city" |
| `teachers` | `get_public_teachers_list_v1(slug,200,0)` + `teacher_role_details.teaching_styles`, ordered once |
| `otherTeachers`, `otherFailed` | `get_public_teachers_other_cities_v1(200,0)`, read only under London |
| `cities` | `cities` with `is_active` |
| `cards` | `peopleChipRows` (Organisers only with `flags.organisersDirectory`) |
| `styleOrder` | `STYLE_NAMES`, then off-list stored names |
| `showJoin` | `useAuth`: signed out |
| `joinHref` | sign-up, returning to `/account/t/details` |
| `addStylesHref` | `/account/t/details`; signed out: sign-in first |
| `classesHref` | `buildCityPath(listSlug,'classes')` |
| `listingForm` | `ListingRequestForm`, section `teachers_directory`, `teacherListingLink` |
| `offNote` | `offCityNote`, when the off city has teachers under Other cities |
| `memoryKey`, `resetKey` | history entry key + slug; slug |
| `onOpenTeacher` | `emitProfileView(listing:teachers)` |
| `onPickCity` | navigate to `teachersPath(slug)` |
| `onRetry`, `onRetryOther` | refetch the failed reads only |

| Mockup case (`prototype/teachers-list/main.tsx`) | Reached when |
|---|---|
| Normal | `state` = `ok` |
| Loading | reads pending (skeleton faces) |
| Could not load | `state` = `failed` |
| City not listed | `state` = `notlive` |
| Empty city | `state` = `empty` |
| Other cities failed | `otherFailed` |
