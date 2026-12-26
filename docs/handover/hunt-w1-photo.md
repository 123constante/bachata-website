# Handover: hunt-w1-photo (P739, B49 B51 B55)

PR #3673 (opened by the bot). Code commit 2e6b142; this handover is the only later commit.

## Needs a decision before merge

`check:dancer-area-isolation` is RED because of this PR. The brief changes shared files and
`src/modules/dancer-app/**` together, and four of the brief's own files are not in
`scripts/dancer-area-isolation-allowlist.json`: `src/lib/upload-validation.ts`,
`src/lib/uploadToR2.test.ts`, `src/lib/__tests__/finishProfileCopy.test.ts`,
`src/components/profile/__tests__/AvatarUpload.facePhoto.test.tsx`. The script says adding a seam is an
orchestrator decision, and the brief forbids `scripts/**`, so it was left alone. Either add the seams,
or split the PR (shared files first, then dancer-app).

## Left

- Paste the PR body below. The brief forbids `gh api` and `gh pr` is refused in this sandbox, so the PR
  still has the bot's TO FILL lines.
- OldPhotoSheet (not in the brief's files): a HEIC that cannot be opened now fails at upload, and the sheet
  shows "That didn't save" with a Try again that resends the same file. "Not now" is the only way out.
  Its `save()` should show the refusal and return to the picker.
- Review points kept because the brief fixes them: a transparent logo over 5 MB gets a white background where
  WebP cannot be written; the 25 MB guard limits bytes, not pixels, so a 108 MP photo may still be too much
  for a weak phone; a crop zoomed 3-4x on a photo over 4096px is softer, and its face check is slightly
  stricter, because it works on the shrunk size.

tsc run on 2e6b142: 0 errors in branch files (`-p .` checks no files here, so `-p tsconfig.app.json` was used).

## PR body

## Summary
Normal phone photos over 5 MB, and HEIC photos, were refused before the app tried to open them. The size limit now applies to what is uploaded, not to what is picked.

- `validateImageFile`: allows HEIC/HEIF; 25 MB memory guard instead of 5 MB; GIF stays at 5 MB; SVG and PDF stay refused.
- `uploadToR2`: re-encodes HEIC, and avatars over 5 MB, before sending. A file with no type is labelled from its extension. Other buckets under 10 MB are unchanged.
- `decodeImage`: a bitmap over 4096px is shrunk before cropping and the original closed.
- The connection message no longer says the photo can be added later. The "max 2MB" hint is gone.

## Needs a decision
`check:dancer-area-isolation` is red: this brief changes shared files and dancer-app files together, and four of them are not on the seam allow-list. See `docs/handover/hunt-w1-photo.md`.

## Tests changed, and why
- PhotoScreen: 6 MB and HEIC are no longer refused by the validator, so the refusal cases now use 26 MB and a HEIC that cannot be decoded.
- PhotoScreen "upload fails": its stand-in for an unknown server message had become identical to the real connection sentence. The fixture changed; the assertion did not.
- photo.spec "first photo": failed 3 of 3 on main because its URL pattern also matched `?return=/app/home`. It now waits for the same exact calls and checks the path.

## Verified on real data
- Shapes surveyed: read-only counts of stored dancer photos: 137 jpg, 89 webp, 21 png, 2 without an extension, 147 with none.
- Checks run: 44 of the new and changed tests failed on the unfixed code first. Full unit run: 43760 passed, 17 failed; the same five files give the same 17 failures on main in this sandbox (12 live-database tests with an invalid key or no network, 5 integrityCouldNotRun). Real Chromium: 8000x6000 shrank to 4096x3072, rotated upright; a 7 MB rotated avatar was sent as a 1.6 MB WebP, upright; an unreadable HEIC sent nothing.
- NOT verified: HEIC opening on a real iPhone; memory use on a low-memory phone; the real storage server (uploads were mocked).

| Job | Result |
|---|---|
| unit-tests | 17 failures, same on main |
| dancer-area-isolation | RED, caused by this PR |
| architecture-guard | red on main too: onboarding-write-doors, p3-refusal-reasons, lint:architecture, check:images (same counts); other checks run passed |
| typecheck | 0 errors in touched files; rpc-typing and wallclock-brand red on main too |
| knip, mojibake, integrity, hook-lint, eslint on touched files | pass |
| perf-budget | build and chunk-cycles pass; bundle-budget red on main too; first-load-requests (no prerendered index.html) and lazy-route-css red here, not compared with main |
| e2e | photo.spec 7 of 7; the rest of the smoke list and the self-test steps were not all run |

## Phone QA
- Sizes checked: 390x844
- Walked: photo screen with a real 8-12 MB JPEG: pick, crop, preview, upload with no signal, retry, saved; repeated with the sign-up poster look on; HEIC refusal message. No sideways scroll.
- Not verified: a real iPhone, 320px width, the preview deployment, and the raffle and organiser steps in a browser (unit tests only).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiALRLRa3QUiMYzkV3B
