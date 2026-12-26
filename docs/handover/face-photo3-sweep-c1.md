# Handover: face-photo3-sweep-c1 (PR #3737)

Done: brief built and pushed. Code head tested: 0d9b7f46b6.
tsc run on 0d9b7f46b6: 0 errors in branch files.
Left: the PR body still holds the bot stub (this session could not edit it: gh api is barred by the task and gh pr edit is refused). Replace the stub sections with the text below.

---

## Summary
Switch sweep slice c1 (brief `docs/briefs/BRIEF-face-photo3-sweep-c1.md` on `brief/face-photo3-sweep-c1`). `AvatarUpload` and `FacePhotoParts` no longer read `facePhoto` / `facePhoto2`; they keep production behaviour (framing check). Switch definitions stay for slice c2.

## Please check before merging
- **`build-smoke` will not be fixed by this PR, and may gain one more reason to fail.** The CI build sets no face switches, so until now `aboutInline` (team-invite journeys, `tests/e2e-build/helpers/journeyHarness.ts`) uploaded a 1px image through the plain path. That image is now refused. Separately, `photoStep` in the same file already fails locally on `main` (drawn circle refused since the dancer photo screen lost its switches). The harness is outside this brief's file list, so it is not edited. It needs a follow-up: a passing photo, or block `/mediapipe/**` so the check returns `unchecked`.
- **One test outside the file list was changed:** `avatarSurfaces.test.tsx`. It ran with the switches unset and expected an initial or person glyph in the empty upload block. Production shows the see-through grey disc, so those two shapes now assert the disc.
- **Kept on purpose:** `FaceRule` / `FaceExamples` still accept `v2` (callers outside the list pass it). The words-less boxed `FaceRefusal` stays because `ZoomConfirm.test` and `FaceRefusalHelp.facePhoto2.test` (not listed) render it. Both can go in c2.
- `AvatarUpload.facePhoto2.test.tsx` keeps a `facePhoto2` mock for its `OldPhotoSheet` case only: that sheet is still behind the switch.
- Tests deleted: switch-off and one-face-check-only cases. The behaviour cases in `AvatarUpload.facePhoto.test.tsx` now run against the framing check.

## CI jobs, run locally
| Job / step | Result |
|---|---|
| typecheck (`tsc --noEmit -p .`) | 0 errors |
| unit tests (`npm run test:unit`, on the first commit) | 44186 passed, 19 failed: 2 in `avatarSurfaces` (fixed, 21/21), 17 in five contract/integrity files that also fail 17 on `main` |
| knip | pass (539, baseline 539) |
| dancer-area isolation, mojibake | pass |
| `npm run lint` | fails, same failure lines as `main` |
| build-smoke (`playwright.build.config.ts`) | branch 37 failed / 36 passed; `main` 36 failed / 37 passed. The one extra passed on rerun |
| phone suite, e2e smoke, perf budget, other workflows | not run |

Preview URL: see the Vercel check on this PR (api.vercel.com is blocked from this session, so it could not be read).

## Verified on real data
- Shapes surveyed: `dancer_profiles.avatar_url`, read-only counts: 254 set, 150 null, 0 empty.
- Checks run: table above; browser walk at 390x844 and 320x700 with the real face model.
- NOT verified: no real face photo, so the zoom and accept steps were not walked in a browser (unit tests only); phone suite and e2e smoke not run; CI results not read.

## Phone QA
- Sizes checked: 390x844, 320x700
- Walked: the upload block on a temporary local harness page: empty, saved photo (stand-in image), circle, and a refused drawn image. No sideways overflow.
- Not verified: the real signed-in pages that host the block, the zoom step, a physical phone.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiCec2Yehrt4KSn2ika
