# Handover: teacher onboarding fix2a
Done: F1 (ensureMyTeachingRole once per mount on a complete profile, switch on only, skipped if the check was shown) and F4 (note names the one missing field) in TeacherProfileCheck.tsx, with tests.
Switches VITE_ENABLE_TEACHER_PROFILE_CHECK and VITE_ENABLE_TEACHER_ROLE_SIGNUP stay OFF; no new switch.
Not verified: prod data shapes (no survey run), browser walk at 390x844.
Next: owner phone test with switches on in a preview before switch-on.
