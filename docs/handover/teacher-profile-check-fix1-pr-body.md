## What
Teacher profile check inside the teacher area (S2b), behind `VITE_ENABLE_TEACHER_PROFILE_CHECK` (OFF). fix1 closes review r1 (BLOCK B1, B2; N2, N5):
- B2: status `no_profile` no longer shows a form whose save can never succeed. It shows NO_PROFILE_TEXT and `Message us on WhatsApp` (NO_PROFILE_CONTACT_URL, same constants as profileCompletion.ts); the area stays closed on that message only.
- N2: after a save the area opens only if the re-check says `complete`. Still incomplete or re-check failed: the form and typed answers stay, with the existing re-check line (`finishScreenNotice`).
- N5: CityPicker shows a caller's `notFoundSlot` INSTEAD of the Request / unavailable prompt. Default callers (none pass the slot) unchanged.
- Found while testing: two taps in one tick both saved (state guard stale). Ref guard added; test.
- Switch off: AreaRoutes unchanged by fix1, area renders as before (test).

Preview (branch alias, not opened from the worker: Vercel blocked by the sandbox network): https://bachata-website-git-claude-teacher-profile-check-web-123constante.vercel.app/account/t

Inventory: docs/handover/teacher-profile-check-fix1-INVENTORY.md

## Verified on real data
- Shapes surveyed: prod read-only counts (stsdtacfauprzrdebmzg): 2 auth accounts with no dancer profile (the no_profile shape is real), 319 dancer profiles: 100 complete, 51 missing only the photo, 34 missing all four, 0 missing only the city.
- Checks run: vitest teacherProfileCheck (22 tests, 5 new ones failed on the unfixed code first: no_profile, re-check incomplete, re-check error, double tap, notFoundSlot), tsc 0 errors in branch files, check:mojibake clean.
- NOT verified: a live signed-in walk on the preview with the switch on (switch is off, Vercel not reachable from the worker). N1: a single missing city or role still says "Add a photo" (copy frozen, owner decides). N3: switch on only after S1 other-cities is on, else the green note is false for off-city teachers. N4: photo error line also shows after a face-check refusal. N7: Message us is a link, mockup draws a ghost button.

## Phone QA
- Sizes checked: 390x844 (real components rendered in jsdom with the app's Tailwind build and org theme, screenshotted in Chromium; no sideways scroll)
- Walked: no_profile message with WhatsApp link over the blurred teaser; save with re-check still incomplete (form and answers kept, "Saved. Still to add: photo." under the button). Compared with mockup sections B and C.
- Not verified: the real preview at 390x844 signed in with the switch on; the real city picker popover and photo upload (mocked in the walk); N1, N3, N4, N7 as above.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiB8qbfgV1wkwFwwgnA
