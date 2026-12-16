# BRIEF face-photo2 s3b: raffle and organiser screens match the specs (PR #3366)

Size: 5 files, 250 lines
Branch: claude/face-photo2-s3 (continue it; do NOT open a new PR).
Specs: branch brief/face-photo2-s2, docs/design/face-photo2/: 7-10 (raffle, dark), 15-18 (organiser, light).
Review: branch claude/review-3366-r1, docs/review/3366-r1.md. Design: https://claude.ai/artifact/T7W4B2WsR8xE1KvZSaiuJ8

## Deliverables (flags.facePhoto2 only; flag off must not change)
1. Organiser photo step: 120px disc, "Take a photo" and "Choose a photo" side by side, sizes and text per specs 15-18.
2. Raffle photo step: 150px avatar, text rgb(245,245,245), example captions 12px, layout per specs 7-10.
3. Zoom screens: heading and Continue button exactly as specs 9 and 17 show them.
4. No "Add a photo to continue." footer while a photo is being checked or zoomed.

Walk at 390x844 with stubbed upload; list every remaining difference per spec. Tests for 1 (button text) and 4.
