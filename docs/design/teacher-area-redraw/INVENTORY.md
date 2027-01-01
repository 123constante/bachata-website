# Teacher area + teacher join/claim: screen inventory

Read at origin/main (git show, no checkout). Prod data: read-only counts via `prod-sql.mjs --read --sql` on 2027-01-01. No personal data.

## Flags and prod state

| Flag (featureFlags.ts) | Env var | Gates | Prod |
|---|---|---|---|
| teacherDancer | VITE_ENABLE_TEACHER_DANCER | /account/t/lessons; lessons step in journey; the dancer-side teacher journey | not verified (Vercel env not read). Expiry in flag-expiry.json 2027-01-11 |
| teacherWayIn | VITE_ENABLE_TEACHER_WAY_IN | /teach, /teach/questions, /teacher-claim/undo/:id (not flag-gated in routes), Home join popup, ClaimBox on teacher pages | not verified. Expiry 2027-01-24 |
| teacherAdminClaim | VITE_ENABLE_TEACHER_ADMIN_CLAIM | /admin/teachers-unclaimed (admin), /claim/teacher-link/:token | note 2026-12-15 says "live". Re-check |
| organiserClassInvites | VITE_ENABLE_ORGANISER_CLASS_INVITES | /join/class/:token, /claim/teacher/:token, invite state in R4 home | not verified |
| switchPillAreas + switchSheetV2 | VITE_ENABLE_SWITCH_PILL_AREAS / _SWITCH_SHEET_V2 | Switch pill/sheet on area screens (AreaFrame, SwitchSheetV2) | not verified |
| claimAnyone | (claimAnyoneFlag.ts) | ClaimAnyonePage and auth return-to routing | not verified; not read |

`/account/t/*` (AreaRoutes area="teacher") has no flag of its own. It is always registered (AnimatedRoutes:327). AuthGuard wraps it. JourneyFirst wraps the teacher tree.

## (A) Signed-in teacher area

Shared base: `RoleAreaPage` -> `RoleAreaFrame` (+ `look/teacherArea.css`) -> `TeacherHome` / `TeacherDetails`. Entry: `src/modules/areas/index.ts` -> `teacher/TeacherAreaPage.tsx`, `teacher/TeacherProfilePage.tsx`.

| # | URL | Reached by | Source | Key states and exact wording |
|---|---|---|---|---|
| A1 | /account/t | Your areas row; Switch sheet; links after sign-up | shared/screens/TeacherHome.tsx, shared/RoleAreaPage.tsx, teacherProfileCheck/TeacherProfileCheck.tsx (TeacherAreaWithCheck) | Title "Teacher". Not a teacher: "You have no teacher area yet", "The teacher area is a separate space for people who teach. Your dancer area stays as it is.", button "Add my teacher area". Said no: "You said no", "Not added". Home: "Finish your page" steps, "Next: ", "Live" / "Hidden" / "Not loaded" tags, "Edit details", "Share my page" / "See my page", "Add your class", "No line-ups yet. When an organiser adds you, they show here.", "These events have no page to share yet.". Loading: "Loading your line-ups". Error: "Your line-ups did not load." + "Try again" / "Check your connection, then try again."; "Your areas did not load" (frame). Also "Add a photo and city". |
| A2 | /account/t/details | "Edit details" on A1; back from lessons | shared/screens/TeacherDetails.tsx, shared/RoleProfilePage.tsx, shared/useRoleDetailsForm.ts, shared/detailsModel.ts | Fields: photo ("Add a photo", "Change photo", "Uploading...", "Wait for your photo to finish uploading.", "Finish choosing your photo first."), WhatsApp, styles ("Tick everything you teach.", "Ticked from your dancer profile. Untick any you do not teach, then save.", "Add your own style", "Type a style name", "Add", "Not on the list? It is added under Other dances."), one year more/fewer, private lessons ("Private lessons", "Add private lessons", "Change your private lessons", "You said you do not give private lessons.", "Not added yet. Students can ask you from your page."). Save: "Saving…", "Nothing changed yet". Errors from shared/errorCopy.ts (e.g. "This did not save. Check your connection, then try again. Nothing you typed is lost.", "Too many saves in a short time. Wait a minute, then try again.", "You are signed out. Sign in again."). Loading: "Your details did not load." + "Try again". |
| A3 | /account/t/lessons | Lessons row on details | modules/teacher-way-in/LessonsPage.tsx (+ LessonStep.tsx, lessonSave.ts) | Gated by teacherDancer (AreaRoutes:45). Switched-off copy: "Your teacher page is switched off, so this was not saved. Message us and we will help." "Message us". |
| A4 | Teacher check (inline on A1-A2, any /account/t/*) | Teacher with no photo/city/role; every open of the area (JourneyFirst + TeacherAreaWithCheck) | teacherProfileCheck/TeacherProfileCheck.tsx, ensureMyTeachingRole.ts | Title "Your profile", "Your page". Copy: "Finish your profile first, then you can use your teacher area. Students find you on the Teachers page once it is done.". Fields: First name, "Choose your city", "Choose your role", "Add your photo" / "+ Add a photo of your face", "Save and open my teacher area", "Uploading...", "Cannot add a photo? Message us", "Cannot find your city? Message us", "Dance role". Saved: "You are on the Teachers page, with your photo." Failure: "We could not save. Your answers are kept. Try again." Duplicate: "Your profile is saved. We think you may already be listed as a teacher, so we have not added a second page. Message us and we will link them." |
| A5 | Add teacher sheet | A1 "Add my teacher area"; Switch sheet | home/DoYouSheet.tsx (imports teacherArea.css); home/useAddArea.tsx | "Skip for now", "Saving…", "DJ area" option. Sheet for the DJ area uses the same file. |
| A6 | Discard sheet | Any A2 form with edits; Back | shared/DiscardSheet.tsx | "Discard changes?", "You have edits that are not saved.", "What you changed is not saved yet. If you leave now, it is lost.", "Keep editing", "Discard" (button word not verified in grep). |
| A7 | Blocked / leave guard | Leave from a dirty form | shared/BlockedState.ts, shared/leaveGuard.ts, shared/useAreaLeaveBlocker.ts | No copy in BlockedState.ts; copy is in DiscardSheet. |
| A8 | Loading (pale waiting screen) | Any A1/A2/A3 open | shared/RoleAreaWait.tsx | "This page did not load", "Check your connection, then try again.", "Try again". Pale screen, no text while loading (not verified). |
| A9 | Error, signed out | Any area URL signed out | components/auth/AuthGuard; errorCopy.ts | Signed-out goes to /auth with returnTo. Copy "You are signed out. Sign in again." |
| A10 | Switch sheet | Area pill (switchPillAreas + switchSheetV2) | components/account/profiles/SwitchSheetV2.tsx, modules/areas/shared/screens/SwitchSheet.tsx | Not verified in detail (not read). Also used by organiser (OrgSwitchPanel). |
| A11 | Compulsory answer redirect | Teacher with unanswered compulsory question opens area | teacher-way-in/JourneyFirst.tsx, journeyDoor.ts, journeyDue.ts | Redirects to /teach/questions (B3) once per visit. |
| A12 | "Finish your page" admin steps | Admin or claim link made the page | TeacherHome.tsx + teacher/finish/finishModel.ts | Two steps, labels in finishModel ("Use a different one", "Yes, use it", "Hide it"). Photo/city/bio/Instagram/WhatsApp copy: "Please add a photo.", "Please pick your city.", "Enter just your Instagram name, like yourname.", "Start your website with https://", "Take links out of your short bio. Put them in the website box.", "Your bio is too long. Keep it under 1,200 characters.". |

Other teacher-area files: areas/teacher/wizardSteps.tsx, shared/teacherShare.tsx ("Share my page"), shared/StyleTicks.tsx, shared/LineupList.tsx, shared/useRoleHome.ts, shared/homeModel.ts, shared/areaApi.ts (RPCs below), shared/look/parts.tsx, shared/look/words.ts, shared/typeScale.ts, shared/teachingStyles.ts.

RPCs the teacher area calls (shared/areaApi.ts, home/rolesApi.ts): my_roles_v1, my_role_intent_v1, set_my_role_intent_v1, my_role_details_v1, save_my_role_v1, set_my_role_declined_v1, my_lineup_appearances_v1, ensure_my_teaching_role_v1 (teacherProfileCheck).

## (B) Join / claim screens

| # | URL | Reached by | Source | Key states and exact wording |
|---|---|---|---|---|
| B1 | Home join popup | Home page "Join" (teacherDancer + teacherWayIn) | teacher-way-in/HomeJoinPopup.tsx; AppChrome.tsx:149 | Button "Join". Opens the way in. |
| B2 | /teach | Join popup; "Join free", "Add your styles", FAQ links; PageClaimBox ("Is this you?") on an unclaimed teacher page | teacher-way-in/TeachPage.tsx (+ views/*, teachState.ts, api.ts) | Gate teacherWayIn. Email code steps: "Send a new code", "Try again", "(opens WhatsApp in a new tab)", "Privacy policy", "Terms". Also the teacher-way-in "Find yourself" search (not read in detail). |
| B3 | /teach/questions | Redirect target after B2 and A11 | teacher-way-in/TeachQuestionsPage.tsx | Gate teacherWayIn. "What do you teach?", "Tick everything you teach.", "Tick what you give. Nothing ticked means none.", "Private lessons?", "No, not me", "No, I do not teach", "Next: a few questions and a photo of your face. Everyone can see your name, city and photo.", "Town not in the list? Pick the nearest city for now. You can change it later.", "Message us", "That did not work. Check your connection and press Sign in again.", "Try again". Also "Your link". |
| B4 | Teacher "This is your page" / "Is this you?" box | Teacher page public (teacher pages closed in prod per 2026-12-15 note) | teacher-way-in/PageClaimBox.tsx | "Is this you?", "Make this page yours. Free.", "This is your page", "Edit my page". Gate teacherWayIn. Not in scope of public page, shown here only for the claim entry. |
| B5 | /teacher-claim/undo/:id | Owner email link | teacher-way-in/UndoClaimPage.tsx | Not flag-gated in routes (AnimatedRoutes:348). "One moment", "No claim here", "This link does not match a claim. Open the newest email again.", "That did not work. Check your connection and try again.", "Try again". |
| B6 | Claimed-page finished screen | After claim | teacher-way-in/FinishedTeacherPage.tsx | "See my page", "Teacher". |
| B7 | /claim/teacher/:token | Organiser class invite email | class-join/TeacherClaimPage.tsx | Gate organiserClassInvites. "Claim my profile", "Create an account to claim it", "I already have an account", "It’s yours", "We’ll check it’s you and link it within a day.", "Use the email or Instagram the organiser has for you, so we can match you.", "Your teacher profile is now on your account.", "See my teacher area", "Go to Bachata Calendar", "Done", "Thanks", "Check your signal and try again.", "This link doesn’t work any more", "Ask the organiser to send you a new one.", "Something went wrong", "Try again", "Loading". |
| B8 | /join/class/:token (class invite: levels and details) | Organiser class invite | class-join/ClassJoinPage.tsx | Gate organiserClassInvites. "Last step: your teacher details", "Levels you teach" (Beginner, Improver, Intermediate, Advanced), "Join and show on the class", "Save and show me on the class", "Show me on the class", "You’re on the class", "The class", "Back to the calendar", same error/done copy as B7. |
| B9 | /claim/teacher-link/:token | Admin "Copy/Share link" (admin-made page) | teacher-claim/TeacherLinkClaimPage.tsx (uses ClaimAnyonePage.tsx) | Gate teacherAdminClaim. "Is this you?", "This is me", "Claim your profile", "Make your teacher profile yours on Bachata Calendar.", "Add your email. We send you a code. This link works once.", "Sign in with your email. We send you a code. This link works once.", "Create account", "I already have an account · Sign in", "Check your email", "Please sign in with the email code first, so we know it is you.", "Already claimed" / "Profile already linked" / "This profile already has an owner.", "Your account already has a profile. Ask the person who sent the link.", "Link not working", "This link doesn’t work any more. Ask the person who sent it for a new one.", "Too many tries. Try again in an hour.", "Something went wrong" / "Something went wrong. Try again.", "Check your connection and open the link again.", "One moment…", "Go to Bachata Calendar". |
| B10 | Sign-up with teaching role | Sign-up path (/auth with returnTo) | auth-otp-routing.ts (isTeacherClaimReturnTo, line ~409) | Not read in full. Listed as sign-up path per owner. |

ClaimAnyonePage.tsx is the same screen family as B9 (claim by email code) with the "This person" / "This link works once." copy. Its route is not in AnimatedRoutes; it is used inside TeacherLinkClaimPage (confirm before redraw).

## DJ overlap (a redraw touches DJs)

Shared and used by the DJ area:
- shared/RoleAreaPage.tsx and RoleAreaFrame.tsx (DjAreaPage uses RoleAreaPage)
- shared/screens/TeacherHome.tsx (DJ home also renders it) and shared/RoleProfilePage.tsx (DJ profile uses it; DjProfilePage imports RoleProfilePage)
- shared/screens/TeacherDetails.tsx (via RoleProfilePage), shared/inputs.tsx, StyleTicks.tsx, LineupList.tsx
- shared/DiscardSheet.tsx, RoleAreaWait.tsx, errorCopy.ts, AccountShell.tsx, AreaFrame.tsx, SwitchSheet.tsx, look/teacherArea.css
- home/DoYouSheet.tsx and home/useAddArea.tsx ("DJ area" option)
- teacher-way-in/teachWayIn.css is also imported by setup-profile/MoreQuestionsFlow.tsx (not DJ).

Teacher-only: teacher/*, teacherProfileCheck/*, teacher-way-in/* (except teachWayIn.css), class-join/*, teacher-claim/*.

## Colour, font, theme sources

- Area look: `src/modules/areas/shared/look/teacherArea.css`. Tokens: --bg #e4e9e6, --card #fff, --fg #14110f, --ink #17161a / #1b2320, --go #f0703a (go-edge #a8400f, go-ink #1a1208), --bad #b42318 / #a11c12, --bad-tint #fdecea, --hair #cbd3ce, --edge #6c7973, --disfg #56605c, --glow rgba(240,112,58,.55), --bar-veil. Shadow inset vars --sd/--sl. Type scale: shared/typeScale.ts. Tests pin .th-home (44px) and .th-quiet.
- Wrapper class `org-theme`; AccountShell and AreaFrame import `@/modules/organiser/theme.css`.
- Join/claim look: `src/modules/teacher-way-in/teachWayIn.css` (colours #f1f4fa, #f2eadb seen; others not read).
- Grep did not show font-family in teacherArea.css; font inherited (not verified).

## Real data shapes (prod, read-only, 2027-01-01)

Teaching profiles (person_roles role='teaching' joined to dancer_profiles):
- 139 teaching profiles: 12 claimed, 127 unclaimed
- 40 no photo, 15 no city, 9 archived, 2 profile inactive

Upcoming line-up appearances (profile_type='teacher', role='teaching' in event_series_program_people_p5, linked to event_occurrence_p5 with occurrence_date >= today, not cancelled):
- 58 teachers with 0 upcoming series
- 35 teachers with 1
- 7 teachers with 2 or more

Caveats: the teacher-to-profile join (program_people.profile_id = dancer_profiles.id) was assumed, not proven. Counts are per series, not per occurrence. Two separate checks.

Other data from earlier notes (2026-12-28 / 12-15, not re-read): 135 teachers then, 37 with upcoming line-ups, max 105 dates on one; 72 of 155 self-signed accounts had no photo.

## Not verified

- Prod flag values (Vercel env not read). Only teacherAdminClaim has a note saying live.
- Full text of TeachPage, LessonsPage, views/*, SwitchSheetV2, auth-otp-routing sign-up screen.
- Exact button labels in DiscardSheet (only the body copy was captured).
- Font family source.
