# BRIEF: teacher onboarding visible fixes (website)

Branch: claude/teacher-onboarding-fixes. Switches VITE_ENABLE_TEACHER_CLAIM_SIGNUP, VITE_ENABLE_TEACHER_PROFILE_CHECK, VITE_ENABLE_TEACHER_ROLE_SIGNUP stay OFF; switch-off behaviour stays byte-for-byte as today. Model: Opus.
Size: 5 files, 150 lines
Design: https://claude.ai/artifact/JirGu1s1YNv7GGZivuNEed (frozen mockup; read it with the Artifact tool, action read; sections B and D)

## Why
An independent side-by-side of the flag-on previews at 390x844 found three differences a person would notice. Owner chose (2026-12-15): fix only these, accept the rest.

## First: INVENTORY
Before building, write docs/handover/teacher-onboarding-fixes-INVENTORY.md (INVENTORY.md style): every field, state and text of the three touched screens (sign-up step 1 from a claim link, the profile-check form with photo states, the saved banner), file:line cited for the current code, any GAP listed, ending with a coverage count.

## Fix (only these three)
1. CLAIM LINK SIGN-UP. Switch VITE_ENABLE_TEACHER_CLAIM_SIGNUP ON: tapping "Create account" on /claim/teacher-link/<token> opens /auth?mode=signup&returnTo=/claim/teacher-link/<token>, which shows the plain step 1 "What do you do?" with only Dancer ticked. Make a sign-up whose returnTo is a teacher claim link (teacherLinkReturnTo in src/modules/teacher-claim/teacherAdminClaimApi.ts) start with Teacher ticked as well (Dancer + Teacher), user can untick. Only when the switch is ON. Check the mockup D to B hand-off and match what it shows after Create account; if the mockup shows the step skipped, say so in the PR body and do the nearest safe thing (pre-ticked), do not invent. Files: src/pages/Auth.tsx (rolesDraft initial value ~line 200, initialSignupRoles in src/lib/auth-otp-routing.ts).
2. DONE BANNER. src/modules/areas/teacherProfileCheck/TeacherProfileCheck.tsx SavedNotice (~line 160): when the city name is not known the text reads "You are on the Teachers page. with your photo." (lowercase after a full stop). With a city keep exactly "You are on the Teachers page. Lisbon, with your photo." (existing tests). Without a city: "You are on the Teachers page, with your photo." If the city name is missing only because the person did not pick one in this session (city already on the profile), look the name up from the saved profile if a cheap existing read allows it; if not, leave it.
3. PHOTO REFUSED, ONE ERROR. In the same form, a refused photo shows two messages: the upload block's own "We can't see your face. Choose a clear photo of just you." plus our red line "The photo did not upload. Your other answers are kept. Try again." Show ONE red note (the specific refusal when there is one, else the upload-failed line) and keep the "Cannot add a photo? Message us" link. Typed answers stay kept; save stays disabled while no photo.
Nothing else changes.

## Failure list (each keeps or gets a test)
photo refused; photo upload network error; save fails (typed input kept); city unknown on banner; claim link signed out / signed in / dead link unchanged; switch OFF unchanged for all three.

## Files
Auth.tsx, auth-otp-routing.ts, TeacherProfileCheck.tsx, their test files.

## Done when
One PR from claude/teacher-onboarding-fixes. Never merge or approve. Final commit subject ends with [worker-done <ticket>].
