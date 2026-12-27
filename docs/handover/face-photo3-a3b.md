# face-photo3 A3b: handover (PR #3768)

The PR body could not be written from this session (`gh pr edit` is refused here and the task
bars `gh api`). **Owner or orchestrator: paste the block below into PR #3768's body.**

tsc run on e7c64936: 0 errors in branch files.

## PR body

<!-- PR-BODY-START -->
Profile photo question (poster "Set up my profile"), old-screen photo props removed, flaky test P781 fixed.

- The three drawing differences on the photo question were **already on main**; nothing to change in `PosterQuestions.tsx`.
- Way out that did not free the page: after a **failed upload** the photo stayed in hand, so Continue stayed hidden. Fixed in `AvatarUpload.tsx`, for the poster question only (`circle`). Continue (off) with its reason, and Back, now return; "Try again" or "Move the photo" hides them again. Other screens keep their behaviour.
- `shared` (FaceRule, FaceExamples, FaceRefusal) and `strict` (judgeFrame, frameFacePhoto) removed. Production had no caller of the other branch; only tests did.
- Tests changed because the behaviour they covered is gone: the non-strict cases in `faceFrame.strict.test.ts`; two couple rows in `faceFrame.test.ts` now expect `one-small` (the strict rule, which production already used); the refusal text in `ZoomConfirm.test.tsx`.
- P781: the hang tests now wait (`setImmediate`, not `vi.waitFor`, which moves the fake clock) until the hanging step is reached. 20 of 20 runs passed (78 tests each).
- One file over the brief's 9: `PosterQuestions.photo.test.tsx` walks each way out with the real uploader.

| CI job step, run locally | Result |
|---|---|
| unit `npm run test:unit` | 44726 passed, 17 failed: live-DB `*.contract.test.ts` (no credentials here) and `integrityCouldNotRun` (also fails on main) |
| unit: hook lint, dancer-area isolation + self-test | pass |
| typecheck: `tsc` | pass |
| typecheck: rpc-typing, wallclock-brand | red, same output on main |
| knip | pass (538, baseline 539) |
| architecture: integrity, legacy tables/RPCs, image widths, plan hygiene, artifact policy, p3 specs, mojibake, going RPCs, entry point | pass |
| architecture: onboarding write doors, p3 refusal reasons, lint:architecture, images (AUDIT_STRICT=1) | red, same output on main (images: one fewer `<img>` here) |
| bom-check, eslint on branch files | pass |
| perf: build, chunk cycles | pass |
| perf: bundle budget, first-load requests, lazy-route CSS | failed locally (unreadable alias block, no prerendered index.html, lazy CSS list); not compared with main; no CSS or vite config changed |
| perf: doc weight, lighthouse | not run (need a live preview) |
| e2e smoke (CI settings on the failing files) | 7 failures (account-settings 1, ambassador-queue 3, dancer-app sign-up photo 3), same 7 on main; `ambassador-queue` :83 and :133 flaky |
| e2e P3 (CI flags) | 148 passed, 10 failed (walk-p3-w4b-onboarding, walk-p3-w4b2-page), same 10 on main |

## Verified on real data
- Shapes surveyed: read-only counts on prod dancer_profiles, not archived: 335 profiles, 117 with no photo, 45 where the photo is the only gap.
- Checks run: unit tests above, photo question walk in Chromium with faked backend (empty, moving, preview, failed upload, cancel, saved), `/code-review low` with no findings.
- NOT verified: a real upload, the real face model (blocked in the walk, so the photo passed unchecked), the real photo-face-check function, a real phone.

## Phone QA
- Sizes checked: 390x844 and 320x844, no sideways spill.
- Walked: photo question, no photo, move, preview, failed upload, Cancel, saved.
- Not verified: a real phone, the preview deployment, refusal and couple screens in a browser (unit tests only).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiDYkadHP4RVB8gGpSF
<!-- PR-BODY-END -->

## Left to do
1. Paste the body into PR #3768 and add the Vercel preview URL (not readable from here).
2. Read the PR's CI checks (not readable from here).
