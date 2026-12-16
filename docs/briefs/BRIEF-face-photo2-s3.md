# BRIEF face-photo2 s3: raffle winner and organiser photo screens

Size: 5 files, 300 lines
Branch: claude/face-photo2-s3 (from origin/main, which has #3356, #3361, #3362). Open one PR.
Design: https://claude.ai/artifact/T7W4B2WsR8xE1KvZSaiuJ8 (owner said "build this" 2026-12-16). Build from the specs, not from this text.
Specs: branch brief/face-photo2-s2, docs/design/face-photo2/. Raffle: 7-10 (dark). Organiser "setting up": 15-18 (light).

## Deliverables (flags.facePhoto2 only; it wins over flags.facePhoto; with facePhoto2 off nothing may change)
`src/components/profile/AvatarUpload.tsx` already does this flow (frameFacePhoto, refusals, ZoomConfirm, busy rules). Read it and follow it. Reuse the same lib and parts; do not edit them or AvatarUpload.
1. `src/modules/raffle-win/profile/PhotoStep.tsx`: frame before cut-out and upload (faces 1). ok = current path. refused = no cut-out, no upload, old photo stays. zoom = nothing uploads without a tap; upload the zoomed square, never the original.
2. Raffle with flags.raffleCutout on: zoom first, cut out the zoomed square, and the existing cut-out preview is the ONLY confirm. If the cut-out returns nothing, show ZoomConfirm instead (never upload a zoom unconfirmed).
3. `src/modules/organiser/p3/onboarding/PersonFlow.tsx` (its PhotoStep): same, faces 1, light tone. No couple option. Keep the `upload` prop path.
4. Continue waits from the pick until the zoom is used or dropped (both screens; PersonFlow via onBusy). A failed upload stays on the zoom step so "Use this photo" can be tapped again. Back/Escape mid-check or mid-zoom ignores the answer and releases the parent.
5. Tests: refused never uploads; zoom uploads the square only after the tap; raffle cut-out on shows one confirm; flags off unchanged. New tests must fail without the fix.
