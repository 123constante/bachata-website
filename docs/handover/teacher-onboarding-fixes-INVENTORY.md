# INVENTORY: teacher onboarding visible fixes (dt_99dd04b20732)

Brief: `brief/teacher-onboarding-fixes:docs/briefs/BRIEF-teacher-onboarding-fixes.md`. Line numbers are on this branch after the fix.

## 1. Sign-up step 1 from a claim link (`/auth?mode=signup&returnTo=/claim/teacher-link/<token>`)

| # | Item | Where | State / text |
|---|------|-------|--------------|
| 1 | Create account link | `src/modules/teacher-claim/TeacherLinkClaimPage.tsx:62,106` | `authHref('signup')`, switch on only (unchanged) |
| 2 | Heading | `src/pages/Auth.tsx:807` | "What do you do?" |
| 3 | Choices | `src/pages/Auth.tsx:810` | Dancer, Organiser, Teacher, DJ (multi-select) |
| 4 | Initial ticks, claim link + switch on | `src/pages/Auth.tsx:205` | **Dancer + Teacher** (was Dancer only). Teacher can be unticked |
| 5 | Initial ticks, switch off or other returnTo | `src/pages/Auth.tsx:207` | Dancer (+ ?userType role), unchanged |
| 6 | Claim link test | `src/lib/auth-otp-routing.ts` `isTeacherClaimReturnTo` | `/claim/teacher-link/<one segment>` only |
| 7 | Nothing ticked | `src/pages/Auth.tsx:852-857` | Continue disabled, reason line (unchanged) |

Mockup D -> B hand-off: the journey strip says "Sign up, ticks Teacher"; no frame shows step 1 skipped. Built: step 1 shown, pre-ticked.

## 2. Profile-check form (`TeacherProfileCheck.tsx`)

| # | Item | Where | State / text |
|---|------|-------|--------------|
| 8 | New-teacher note | `:26` | "Finish your profile first, then you can use your teacher area. Students find you on the Teachers page once it is done." |
| 9 | Existing-teacher note | `:27` | "One thing is missing. Add a photo to keep using your teacher area." |
| 10 | First name | `:118` | input, or "First name done" tick |
| 11 | City | `:121-127` | any-city picker + "Cannot find your city? Message us", or tick |
| 12 | Dance role | `:133` | Leader/Follower/Both, or tick |
| 13 | Photo, empty | `:138-139` | upload block + "+ Add a photo of your face" |
| 14 | Photo, uploading | `:149` | button "Uploading..." disabled |
| 15 | Photo refused (face check) | `:56-60,142` | **one red note: the block's own refusal**; our line hidden; "Cannot add a photo? Message us" kept (`:143`) |
| 16 | Photo network/upload error | `:142` | "The photo did not upload. Your other answers are kept. Try again." + Message us |
| 17 | Save button | `:148-149` | disabled until all needed fields set, while saving or uploading |
| 18 | Save error | `:29,151` | "We could not save. Your answers are kept. Try again." typed answers kept |
| 19 | Re-check incomplete | `:152` | finishScreenNotice line, form kept |
| 20 | Loading / no profile | `:183,189` | blank busy / no-profile message + contact (unchanged) |

## 3. Saved banner (`SavedNotice`)

| # | Item | Where | State / text |
|---|------|-------|--------------|
| 21 | City known | `:167` | "You are on the Teachers page. Lisbon, with your photo." (unchanged) |
| 22 | City not known | `:167` | **"You are on the Teachers page, with your photo."** (was "...page. with your photo.") |
| 23 | Possible duplicate / not listed | `:157-158,173-174` | amber notices + Message us (unchanged) |
| 24 | not_teacher | `SavedNotice` | nothing (unchanged) |

## GAPs

- G1: city already on the profile -> name unknown. `useProfileCompletion` returns only status/missing/profileId; no cheap existing read gives the city name, so the banner uses #22 (brief: "if not, leave it").
- G2: refusal detection reads the photo block's DOM (`[data-testid="face-refusal"]`) because `AvatarUpload` has no refusal callback and is outside the brief's files. Shared cause: `AvatarUpload` should expose `onRefused`; named in the PR.

Coverage: 24 items, 24 cited, 2 GAPs.
