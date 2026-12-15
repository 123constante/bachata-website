# INVENTORY: teacher onboarding fix2b (touched screens)

Auth sign-up City step (src/pages/Auth.tsx)
- City label + CityPicker id=signup-city (Auth.tsx ~901): option list = switched-on cities by default; with VITE_ENABLE_TEACHER_ROLE_SIGNUP on AND Teacher ticked, anyCity (search_cities_any_v1). COVERED (new test).
- Role step Teacher toggle (rolesDraft, ~813): drives anyCity. COVERED.
- "City is required." error, "Message us to add your city" link: unchanged. COVERED.
- States: switch off / on-no-Teacher / on+Teacher. COVERED (3 tests).

Claim page (src/modules/teacher-claim/TeacherLinkClaimPage.tsx)
- Intro line (~100): switch on+signed out = Create line; switch on+signed in = "Sign in with your email..." wording (same as switch off). COVERED.
- Buttons (This is me / Create account / sign-in links): unchanged. COVERED.

GAPS: none. Coverage: 8 of 8 covered.
