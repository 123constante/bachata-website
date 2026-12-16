# BRIEF face-photo2 s5: old-photo sheet

Size: 5 files, 400 lines
Branch: claude/face-photo2-s5 (from main, one new PR).
Design: https://claude.ai/artifact/T7W4B2WsR8xE1KvZSaiuJ8
Specs (build from these, they beat this text): branch brief/face-photo2-s2, docs/design/face-photo2/ 23-sheet to 27-did-not-save.
Everything behind flags.facePhoto2; flag off renders and requests nothing new.

## Deliverables
1. Read the signed-in person's own flag with `get_my_photo_flag_v1` (check its signature in the generated types). Show the sheet ONLY while the flag's photo_url equals `dancer_profiles.avatar_url`. Mounted once for signed-in pages, not on sign-in or the photo screens themselves. Once per visit; "Not now" closes it and the photo stays up.
2. Sheet screens exactly as specs 23-27: sheet, checking, we zoomed, refused (old photo stays), did not save (Try again keeps the picked photo). Reuse the existing face check, ZoomConfirm and upload code; a refused photo never uploads; only the confirmed square saves.
3. After a good save the sheet closes and does not return.
4. Tests: each state, flag off, photo_url mismatch, not signed in, stale check ignored, Not now while saving disabled (spec 27/24 "off" button). CI repo guard tests pass (no raw ellipsis or curly quotes in source).

Do not edit FacePhotoParts.tsx refusal/help-link styling (separate follow-up).
