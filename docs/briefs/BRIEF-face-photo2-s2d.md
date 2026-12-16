# BRIEF face-photo2 s2d: teacher and signup callers

Size: 5 files, 100 lines
Branch: claude/face-photo2-s2d (from origin/main). Open one PR.
Design: https://claude.ai/artifact/T7W4B2WsR8xE1KvZSaiuJ8 (owner said "build this" 2026-12-16).
Specs: branch brief/face-photo2-s2, docs/design/face-photo2/ (19-22: couple, teacher and DJ only).

## Fix
1. Every gate on `flags.facePhoto` that holds saving or leaving becomes `flags.facePhoto || flags.facePhoto2`, in:
   - `src/modules/organiser/self-signup/SelfSignupPage.tsx` (around line 148)
   - `src/modules/areas/shared/RoleAreaPage.tsx` (around lines 112 and 148)
   - `src/modules/areas/teacher/finish/FinishYourPage.tsx` (around line 193)
   Grep each file for every `facePhoto` use.
2. Pass `allowCouple` to `AvatarUpload` in `FinishYourPage.tsx` and `src/modules/areas/teacherProfileCheck/TeacherProfileCheck.tsx`. No other caller gets it.

With both flags off nothing may change. One test file: with only facePhoto2 on, leave/save is held while the photo block is busy, and both teacher screens pass `allowCouple`. It must fail without the fix.

Do not touch AvatarUpload, ZoomConfirm or faceFrame.
