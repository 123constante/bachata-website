# BRIEF face-photo s3 fix 1: review r1 BLOCK

Size: 4 files, 70 lines. Branch: `claude/face-photo-s3` (already exists, PR #3124 open). Add to it. Do not merge.
Read the review first: `git show origin/claude/review-3124-r1:docs/review/3124-r1.md`.

## First step: inventory
For each of the three screens fixed in s3, open every PARENT/wrapper that renders it and list each link or button that leaves while the photo block is busy. Add them to `docs/handover/face-photo-s3/INVENTORY.md` and correct the coverage count. The doc does not count in Size.

## Change (flag ON only; flag OFF exactly as main)
1. Blocker: the "Save later" link in `SelfSignupPage.tsx` (lines 92 and 144) under `AboutYouScreen` stays live while busy. Pass busy up to the page and make the link inert, the same way s3 did the other links.
2. `AvatarUpload.tsx`: the Remove (X) button is disabled while busy.
3. `AboutYouScreen.tsx`: no new photo can be picked while its own Save is running (the screen then leaves and loses it). A small `disabled` prop on AvatarUpload is fine.
4. Tests in the existing `AvatarUpload.busy.test.tsx` for 1-3; each must fail on b9dad4689.

## Not in scope
Dancer4 shell settings link, teacher FinishYourPage Back, admin join AboutStep (next slice). uploadToR2 timeout.

## Design
Spec `docs/design/face-photo-s2-spec.md` (branch brief/face-photo-s2), case 14. No new screens, copy or styles.
