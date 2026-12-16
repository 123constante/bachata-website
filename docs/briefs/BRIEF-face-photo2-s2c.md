# BRIEF face-photo2 s2c: upload box matches the mockup

Size: 5 files, 150 lines
Branch: claude/face-photo2-s2c (from origin/main, which has #3356). Open one PR.
Design: https://claude.ai/artifact/T7W4B2WsR8xE1KvZSaiuJ8 (owner said "build this" 2026-12-16).
Specs: branch brief/face-photo2-s2, docs/design/face-photo2/. Review: branch claude/review-3356-r2, docs/review/3356-r2.md.

## Fix (facePhoto2 path only; with the flag off nothing may change)
1. `AvatarUpload.tsx` around line 381: the four examples show only when there is no saved photo (specs 12 and 14 show none), and come back after Remove.
2. `AvatarUpload.tsx` around line 328: "Upload Photo" is see-through with a #777 border, as in the specs.
3. `ZoomConfirm.tsx` around line 50: a portrait original must not show as a narrow strip; size it as specs 13 and 20 show.
4. `src/lib/faceFrame.ts` around line 58: couple mode (two faces asked) with only one face detected must refuse as `one-small`, never zoom that one face under "your faces". One-face mode unchanged.
Add tests for 1 and 4; each must fail without the fix.

Do not touch the callers of AvatarUpload: another worker is on them.
