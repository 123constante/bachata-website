# BRIEF face-photo2 s4: dancer photo screen (/app/me/photo)

Size: 5 files, 300 lines
Branch: claude/face-photo2-s4 (from origin/main, which has #3356, #3361, #3362, #3364). Open one PR.
Design: https://claude.ai/artifact/T7W4B2WsR8xE1KvZSaiuJ8 (owner said "build this" 2026-12-16). Build from the specs, not from this text.
Specs: branch brief/face-photo2-s2, docs/design/face-photo2/, screens 1-6 (dark).

## Deliverables (flags.facePhoto2 only; it wins over flags.facePhoto; with facePhoto2 off nothing may change)
`src/components/profile/AvatarUpload.tsx` already does this flow (frameFacePhoto, refusals, ZoomConfirm, busy rules). Read it and follow it. Do not edit it, ZoomConfirm, FacePhotoParts or faceFrame.
1. `screens/photo` (PhotoScreen + useFaceCheck + photoScreenDeps): frame the CROPPED blob (faces 1), never the original file. ok = current path. refused = stay in the crop with the reason, nothing uploads. zoom = show ZoomConfirm; only the zoomed square goes on to save, and only after "Use this photo". No second confirm screen for the same photo.
2. Before-picking and refused states match specs 1-6 (rule line, examples only when there is no saved photo, button text).
3. Save is locked while checking. A failed save keeps the zoomed square so it can be tried again. Back, a new pick or "Choose another photo" drops any running check or zoom; the old photo stays.

Tests: refused never uploads; zoom saves the square only after the tap; stale answers ignored; flag off unchanged. New tests must fail without the fix.
Walk at 390x844 with stubbed upload; list every difference from the specs, including text colour and size, and fix those inside these files.
