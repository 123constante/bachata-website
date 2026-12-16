# BRIEF face-photo2 far: "too far away" on the dancer photo screen

Size: 5 files, 80 lines
Branch: claude/face-photo2-far (from main, one new PR).
Design: https://claude.ai/artifact/T7W4B2WsR8xE1KvZSaiuJ8
Spec: branch brief/face-photo2-s2, docs/design/face-photo2/3-zoom-would-be-blurry.
Everything is behind flags.facePhoto2. With the flag off, nothing changes.

## Bug
Rule: a zoom square under 200px of the person's own picture is refused as "far"
(src/lib/faceFrame.ts, MIN_SIDE). The dancer photo screen (PhotoScreen.tsx,
renderOutput) stretches or shrinks the chosen crop to OUTPUT_SIZE (1024) before
frameFacePhoto sees it. So the 200px rule is measured on resized pixels: a small
photo gets a blurry zoom instead of the refusal. Seen on the flag-on preview.
AvatarUpload passes the original file and is correct.

## Deliverables
1. src/lib/faceFrame.ts: frameFacePhoto and judgeFrame take an optional scale
   (pixels of the judged picture per pixel of the person's own picture, default 1).
   Both "far" tests use MIN_SIDE * scale.
2. useFaceCheck.ts and PhotoScreen.tsx: pass scale = OUTPUT_SIZE / cropRect(...).side
   for the same view that renderOutput draws. Do not change the uploaded picture.
3. Tests (existing faceFrame and photoFace2 test files): small source gives "far";
   large source shrunk to 1024 whose face has at least 200 own pixels still zooms;
   AvatarUpload behaviour (no scale) is unchanged.
