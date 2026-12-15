# Handover: teacher onboarding fix2b
- Done: F2 (Auth.tsx sign-up CityPicker gets anyCity when switch on AND Teacher ticked) and F5 (claim page create line only when signup && !user).
- Tests: AuthSignupTeacherCity.test.tsx (new) and 3 cases added to teacherClaimSignup.test.tsx; all pass.
- Switches unchanged and OFF; TeacherProfileCheck.tsx untouched.
- Not verified: browser walk at 390x844, full CI chain, knip.
- Next: owner review; remove switches per flag-cleanup schedule.
