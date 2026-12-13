# Handover: face-photo slice 2 (dt_ab362aea0180)

Branch `claude/face-photo-s2`. Code commit 81d5852. PR: NOT opened (worker is forbidden `gh api`; owner/orchestrator opens it with the body below; compare link https://github.com/123constante/bachata-website/pull/new/claude/face-photo-s2).
Inventory: `docs/handover/face-photo-s2/INVENTORY.md` (coverage 16/16 AvatarUpload states; 4 caller busy-wiring GAPs for later slices; admin app not inspected).

## Done
- `AvatarUpload.tsx`: flag-on path validate -> checkFacePhoto -> uploadToR2; refusal box, help link from 2nd refusal, `Checking your photo&hellip;` (disabled, no icon, plain disc), input reset, second pick ignored, unmount-safe (busy released on unmount), X clears refusal, examples hidden after an accepted photo. Flag-off path is the old code untouched.
- Tone: detected from the inherited text colour (light text = dark tone). All five callers render inside the dark app today, so they get dark (#ff7a6b).
- `FacePhotoParts.tsx`: FaceRule, FaceExamples (SVG as JSX), FaceRefusal, faceWords, FACE_RULE.
- `auth-otp-routing.ts`: `whatsAppWith` exported (one word).
- Tests: `src/components/profile/__tests__/AvatarUpload.facePhoto.test.tsx` (13).
- tsc run on 81d5852: 0 errors in branch files.

## Left / next
- Open the PR with the body below.
- s3+: callers' Save/Continue busy wiring (FinishProfile, AboutYouScreen, Dancer4Flow, AboutStep), dancer photo screen, raffle, organiser account.
- Spec button width 125.7 vs ours 131 (Button component font metrics); not adjusted.

## PR body

## Summary
Slice 2 of face-photo: `AvatarUpload` runs the shared one-face check (`checkFacePhoto`) before `uploadToR2` when `flags.facePhoto` is on. Refused photos (none/many/small/cut) are never uploaded; the old photo stays and a refusal box shows the refused picture and the words; from the 2nd refusal a "Think this is wrong? Message us" WhatsApp link appears. New presentational parts in `src/components/profile/FacePhotoParts.tsx` (`FaceRule`, `FaceExamples`, `FaceRefusal`, `faceWords`, `FACE_RULE`). `whatsAppWith` exported from `auth-otp-routing.ts`. Flag OFF: same DOM, same requests. Callers not edited. Brief: brief/face-photo-s2 docs/briefs/BRIEF-face-photo-s2.md.

Preview URL: not fetched (api.vercel.com is blocked by this worker's network policy); see the Vercel check on this PR.

## Verified on real data
- Shapes surveyed: no DB read or write in this slice; photo shapes are the six checkFacePhoto verdicts (ok, unchecked, none, many, small, cut) x photo present / absent, plus first vs second refusal, unmount mid-check, same file re-picked, upload error.
- Checks run: vitest AvatarUpload.facePhoto.test.tsx 13/13 and avatarSurfaces.test.tsx 21/21; vitest on all five callers' module tests + src/lib 2620 passed; tsc --noEmit 0 errors in branch files; check:mojibake clean; /code-review low, one nit (examples stay hidden after Remove; kept, brief says hidden once accepted this visit).
- NOT verified: the real model on real face photos (only a blank image, which the real MediaPipe check refused as none); full vitest suite and npm run lint chain; Vercel preview (no API access from this worker).

## Phone QA
- Sizes checked: 390x844 in Chromium, flag on, dark harness page mimicking the spec screen: rule 15/21 bold, examples 70px figures with 62x62 thumbs centred, refusal box 98px tall with 74x74 thumb, text 14/19.6 #ff7a6b, help link 44px tall, 14px gaps all match the spec.
- Walked: idle, pick a blank image (real checkFacePhoto ran in the browser, verdict none, box shown, no upload), pick again (help link shown).
- Not verified: the checking state in the browser (the check finished under 150 ms; covered by unit test), light-tone callers on a phone, real phone.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiBZVApjnDi4ksF7LqP
