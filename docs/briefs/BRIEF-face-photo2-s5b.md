# BRIEF face-photo2 s5b: help link and old-photo sheet follow-up

Size: 5 files, 150 lines
Branch: claude/face-photo2-s5b (from main, one new PR).
Design: https://claude.ai/artifact/T7W4B2WsR8xE1KvZSaiuJ8
Specs (they beat this text): branch brief/face-photo2-s2, docs/design/face-photo2/6-drawing-or-no-face. Review notes: docs/review/3375-r1.md on branch claude/review-3375-r1.
Everything behind flags.facePhoto2. With the flag off, nothing changes.

## Deliverables
1. Help link under a refusal (FacePhotoParts.tsx, FaceRefusal, facePhoto2 branch only, the one with `words`): 13px/21px, centred, "Think this is wrong? " not underlined, only "Message us" underlined. Keep the 44px tap height, the href and the full text content. The flag-off look stays as it is.
2. Old-photo sheet safety: do not show it on `/door/...` (NO_SHEET). Before `saveNewAvatar`, check the signed-in user is still the one who picked the photo; if not, save nothing. After a good save also invalidate `MY_DANCER_SUMMARY_ROOT`.
3. While a zoomed (confirmed) photo is saving, the sheet shows the words "Saving your photo" (same look as the checking state, spec 24).
4. Tests for 1-3, including an account switch during a save.
