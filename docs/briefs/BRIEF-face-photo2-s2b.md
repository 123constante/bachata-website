# BRIEF face-photo2 s2b: dancer callers hold Save while the new photo check runs

Size: 5 files, 120 lines
Branch: claude/face-photo2-s2b (from origin/main, which has #3356). Open one PR.
Design: https://claude.ai/artifact/T7W4B2WsR8xE1KvZSaiuJ8 (owner said "build this" 2026-12-16).

## Problem
The callers of `AvatarUpload` pass `onBusyChange` (and hold Save / leave controls) only when `flags.facePhoto` is on. With `flags.facePhoto2` alone, Save can run mid-check or on the zoom step and the new photo is lost.

## Fix
In these four files, every gate on `flags.facePhoto` that holds saving or leaving must be `flags.facePhoto || flags.facePhoto2`:
- `AboutStep.tsx` (admin-organisers/join)
- `AboutYouScreen.tsx` (organiser/claim-link; `disabled` too)
- `Dancer4Flow.tsx`
- `src/pages/FinishProfile.tsx`
Grep each file for every `facePhoto` use, not only `onBusyChange`. With both flags off nothing may change.

One test file: with only facePhoto2 on, Save is held while the photo block reports busy. It must fail without the fix.

Do not touch the teacher screens (RoleAreaPage, FinishYourPage, TeacherProfileCheck): next slice. Do not touch AvatarUpload, ZoomConfirm or faceFrame: another worker is on them.
