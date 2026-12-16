# BRIEF face-photo2 teacher button: no "Uploading..." while the zoom waits for a tap

Size: 3 files, 40 lines
Branch: claude/face-photo2-teacher-btn (from main, one new PR).
Design: https://claude.ai/artifact/T7W4B2WsR8xE1KvZSaiuJ8
Everything is behind flags.facePhoto2. With the flag off, nothing changes.

## Bug
TeacherProfileCheck.tsx shows "Uploading..." whenever AvatarUpload is busy. With the
flag on, AvatarUpload also reports busy while the zoomed photo waits for
"Use this photo", when nothing is uploading.

## Deliverables
1. AvatarUpload.tsx: optional prop onZoomWaitChange(waiting: boolean), true only while
   the zoom step is shown and nothing is uploading; false on every way out, including unmount.
2. TeacherProfileCheck.tsx: while waiting, the button reads "Save and open my teacher area"
   and stays disabled. While checking or uploading it reads "Uploading..." as today.
3. Tests in TeacherProfileCheck.test.tsx (extend its AvatarUpload stand-in).
