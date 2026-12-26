# Brief: fix(photo): big and HEIC photos are accepted on every photo step (P739, B49 B51 B55)
Brief-version: 2
Branch: claude/hunt-w1-photo
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 13 files, 400 lines
Design: no layout change (only error sentences and one hint line)

## Goal
A dancer can use any normal phone photo. The size limit applies to what is uploaded, never to what is picked.

## What main lacks
- Phone photos over 5 MB and HEIC photos are refused before the app tries to open them -- grep: HEIC_MESSAGE

## Files
- src/lib/upload-validation.ts
- src/lib/uploadToR2.ts
- src/modules/dancer-app/screens/photo/decodeImage.ts
- src/modules/dancer-app/screens/photo/uploadFailure.ts
- src/components/profile/AvatarUpload.tsx
- src/lib/uploadToR2.test.ts
- src/lib/__tests__/finishProfileCopy.test.ts
- src/modules/dancer-app/screens/photo/__tests__/PhotoScreen.test.tsx
- src/modules/dancer-app/screens/photo/__tests__/photoExits.test.tsx
- src/components/profile/__tests__/AvatarUpload.facePhoto.test.tsx
- src/components/profile/__tests__/AvatarUpload.facePhoto2.test.tsx
- tests/e2e/dancer-app/photo.spec.ts

## What to build
1. Inventory first: re-read each bug below against current main before changing anything. Write each new test and see it fail on unfixed code.

### Bugs (proved on main f6467ca1f)
- B49 present: src/lib/upload-validation.ts:1 and :34-37 apply 5 MB to the RAW file ('Maximum is 5 MB'). PhotoScreen.tsx:226 calls validateImageFile before decode; the refusal returns to pick. Only a 1024px JPEG crop is ever uploaded (cropModel.ts:9-10 OUTPUT_SIZE 1024, quality 0.86), so raw size is irrelevant there. Same check blocks AvatarUpload.tsx:100/135/212, OldPhotoSheet.tsx:131, raffle PhotoStep.tsx:91/131/182, PersonFlow.tsx:413/457/536, OnboardingFlow.tsx:939. uploadToR2.ts:74-85 already downscales, but only above 10 MB, so that path is unreachable from these callers. Server cap is 10 MB per image (admin storage-sign-upload/handler.ts:55). Prod auth_funnel_daily, 23-25 Dec: reached 15, picked 12, refused/wrong 4, refused/face 2, saved 12. 'wrong' mixes size, type and unreadable, each counted once per page load, so it does not prove size was the cause.
- B51 present: upload-validation.ts:3-13 has no heic/heif in types or extensions, so line 30 answers 'Only image files are allowed... Got "image/heic"' and decodePhoto (decodeImage.ts:39) is never tried. Deliberately pinned: PhotoScreen.test.tsx:75, also :266-275 and :335. The server also refuses raw HEIC (handler.ts:57-63 MIME_TO_EXT, 422), so the validator alone cannot be loosened: every caller that sends the original file needs conversion first. How often a real iPhone hands over HEIC is unproven; no log separates it.
- B55 present: upload-validation.ts:42-43 ends 'you can add your photo later.' uploadFailure.ts:27 passes it through unchanged and PhotoScreen.tsx persist() shows it via setFailure(photoUploadFailureMessage(cause)), while PhotoScreen.tsx:522 says 'A photo is required'. The same sentence reaches AvatarUpload, OldPhotoSheet, raffle PhotoStep, PersonFlow and OnboardingFlow through uploadErrorMessage. photoExits.test.tsx:101 and finishProfileCopy.test.ts:51 compare against the constant, so they stay green and do not guard the wording.

### Fix
Root cause: limits meant for the UPLOADED file are applied to the PICKED file. Fix it in the two shared files; the callers stay as they are.

1. upload-validation.ts, validateImageFile: judge only what can be opened. Allow image/heic, image/heif and .heic/.heif. Replace 5 MB with a raw memory guard of 25 MB (my number, not measured), worded 'That photo is too big to open (31 MB). Choose a smaller one or take a new photo.' Keep GIF at 5 MB, because uploadToR2 never resizes GIFs. SVG and PDF stay refused.

2. uploadToR2.ts: the output rule lives here. Re-encode with the existing reencodeFlyer when (a) the image type is not one the server accepts (HEIC/HEIF), or (b) bucket is 'avatars' and the file is over 5 MB, or (c) it is over 10 MB, as now. Set limitBytes to 5 MB for avatars. Other buckets under 10 MB are untouched. Work out the type from the extension when file.type is empty: today such a file passes the validator by extension, then goes up as application/octet-stream, which the server refuses. If HEIC cannot be decoded, throw one exported HEIC_MESSAGE: 'This phone photo type (HEIC) cannot be opened here. Take a new photo, or choose a JPG.' For an avatar of 5 to 10 MB that will not decode, say 'We could not open that photo', not 'The limit is 10 MB'.

3. decodeImage.ts: PhotoScreen crops locally and needs no conversion. On decode failure, use HEIC_MESSAGE for HEIC and today's sentence otherwise. After decoding, shrink a very large bitmap (long edge over about 4096) and close the original, so a 48 MP photo (about 190 MB decoded) is not held while cropping. Run the 256px minimum check on the ORIGINAL size, keep the short side at 1024 or more where the source has it, and apply the orientation logic before the shrink changes the dimensions.

4. B55: UPLOAD_NETWORK_MESSAGE = 'Photo upload failed. Check your connection and try again.' No skip promise anywhere. Leave out 'your photo is still here': AvatarUpload does not keep the pick after a failure.

5. AvatarUpload hint: 'Recommended: Square JPG or PNG.'

Leave the accept attributes alone: whether iOS converts to JPEG may depend on them, and that is untested.

### Tests
Must be red on current main:
- validateImageFile table: 6 MB and 12 MB JPEG ok; image/heic ok; '.HEIC' with empty type ok; 26 MB refused; 6 MB GIF refused; SVG and PDF refused.
- uploadToR2 table with injected decode/canvas deps: a 7 MB avatar JPEG sends a body under 5 MB; HEIC is sent as webp or jpeg, never image/heic; undecodable HEIC throws HEIC_MESSAGE with zero network calls; '.jpg' with empty type is sent as image/jpeg. Controls that stay green: 3 MB avatar sent byte for byte; 7 MB 'events' image unchanged.
- PhotoScreen, normal and sign-up: 7.3 MB JPEG reaches photo-crop, then saves; HEIC with a working decode reaches crop; HEIC with a failing decode shows HEIC_MESSAGE and the pickers stay.
- One 7 MB pick through AvatarUpload, OldPhotoSheet, raffle PhotoStep and PersonFlow: upload is called and no size error shows.
- Copy guard: UPLOAD_NETWORK_MESSAGE and every sentence photoUploadFailureMessage can return never match /later|skip/i. Also render the sign-up step with a network failure and assert the same.
- decodeImage: an 8000x6000 bitmap is shrunk and the original closed; EXIF 6 is still upright; a 5000x200 photo is still refused as too small.

Walk at 390x844: real 8-12 MB JPEG through sign-up photo to saved, then upload offline and retry. Chromium cannot prove HEIC success; that needs a real iPhone, so list it as 'Not verified'.

### What can go wrong (test each)
- Memory: raw files over 5 MB are now decoded on the phone. Low-memory phones may fail or reload the tab. The shrink lowers what is held, not the decode peak; the 25 MB guard limits bytes, not pixels.
- Double rotation: the re-encoder uses imageOrientation 'from-image' and output carries no EXIF, so it should be upright, but a browser that ignores the option would store it sideways. PhotoScreen has its own correction; reencodeFlyer does not.
- HEIC outside Safari: the face check returns 'unchecked', which lets the upload through; the re-encode then fails with the HEIC sentence. Nothing is saved and the old photo stays.
- Browsers that cannot write WebP fall back to JPEG on white, so an organiser logo PNG over 5 MB with transparency gains a white background. Such files are refused today.
- Save order is unchanged (upload, save, then delete the old one). A failed upload keeps the crop and the old photo; a failed save retries without uploading again.
- 'uploadToR2.test.ts:110 files at exactly the cap are sent as they are' may need its bucket changed if it uses avatars.
- uploadToR2 is shared with organiser flyer and video uploads; the bucket condition keeps them unchanged, and the control tests prove it.
- Raffle error tags change: undecodable HEIC counts as upload:failed, not validate:failed.
- The funnel cannot confirm the size theory afterwards, since 'wrong' stays one bucket. Splitting it needs an admin allowlist change; not recommended in this job.
- I read code only: no tests were run and nothing was tried on a phone.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: n/a because every photo step sits behind sign-in, which is unchanged
- No signal: the upload fails with the network sentence, the crop and old photo are kept, retry works
- Reload or Back: the pick is lost as today; the old photo is unchanged
- Second save: a failed save retries without uploading again; a test proves one upload
- Account type: the same shared validator serves dancer, raffle and organiser photo steps; test one of each
- Off or not loaded: n/a because no switch and no data read changes

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
