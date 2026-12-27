## Summary
- Sign-up step 8 now runs the shared photo uploader inside the step (P772). One tap opens the picker; one "Use this photo" saves and moves to step 9.
- PosterSteps.tsx and photoStep.css are the drawn files, byte for byte.
- New `useFaceSend` holds the send, retry, owner check, error words, counts and sign-out for both the photo screen and step 8.
- A reload on step 9 stays on step 9. A reload whose save landed but whose answer was lost opens step 8 with the saved photo, then the bio.

## For the owner to decide
- Someone who already has a saved photo and picks a new one that is refused, or hits the daily limit, has no "keep my current photo" button. They must go Back and forward again, or reload. The drawing and the brief (item 7, idle stage only) say so, so it is not changed here.

## Files outside the brief's list
- `posterWalkG.test.tsx`: it rendered PosterPhoto with the removed prop and said step 8 has no offline line. The brief now asks for the uploader's offline line, so the test expects it exactly once.
- `tests/e2e/dancer-app/photo.spec.ts`: its step 8 test looked for the old tile; it now looks for the uploader's button.
- Size: over the 400-line guide, mostly tests (about 240 new test lines).

## INVENTORY.md
| Step 8 state | Test | Screenshot |
|---|---|---|
| No photo | yes | 1-empty |
| Move and zoom | yes | 2-move |
| Checking | yes | 3-checking |
| Refused | yes | 4-refused |
| Preview | yes | 6-preview |
| Saving | yes | 9-saving |
| Failed save | yes | 7-failed |
| Saved photo | yes | 11-saved |

Coverage: 8 of 8 by test, 8 of 8 by screenshot. Also covered by test: daily limit, zoom confirmation, background removal with Skip, signed out, failed sign-out, offline, picker cancelled, left during Saving.

Screenshots: [390x844 a](https://github.com/123constante/bachata-website/blob/claude/signup-photo-build/docs/handover/signup-photo-build/390x844-a.png), [390x844 b](https://github.com/123constante/bachata-website/blob/claude/signup-photo-build/docs/handover/signup-photo-build/390x844-b.png), [320x568 a](https://github.com/123constante/bachata-website/blob/claude/signup-photo-build/docs/handover/signup-photo-build/320x568-a.png), [320x568 b](https://github.com/123constante/bachata-website/blob/claude/signup-photo-build/docs/handover/signup-photo-build/320x568-b.png)

## Checks per CI job
| Job | Result |
|---|---|
| unit-tests | Full run before the last merge from main: 44,955 passed, 17 failed. 12 need the live database (no network here); 5 in integrityCouldNotRun also fail on main here. After the merge: 2,006 dancer-app screen and photo tests pass. |
| typecheck | tsc 0 errors. check:rpc-typing and check:wallclock-brand red, same on main. |
| architecture-guard | legacy-tables, legacy-program-rpcs, image-widths, p3-specs, mojibake, entry-point, going-legacy, integrity pass. onboarding-write-doors, p3-refusal-reasons, lint:architecture, check:images red, same on main; none names a file in this PR. |
| knip-guard, dancer-area isolation, bom-check | pass |
| perf-budget | build and chunk-cycles pass. bundle-budget, first-load-requests, lazy-route-css red here, same on main. |
| e2e | welcome-scroll 6 of 6 with the p3 switches. photo.spec 11 of 11 with the poster switches on, over two runs (the step 8 test was updated in between). The rest of the e2e lists was not run. |
| phone-qa, seo-check, workflow-lint | not run here |

## Verified on real data
- Shapes surveyed: production dancer_profiles, counts only: 411 rows, 258 with a photo and 153 without; 43 of the 258 have a bio; 153 of the 258 were uploaded by the person. Photo and no photo are both in the tests and the browser walk; a photo not uploaded by the person uses the unchanged delete rule.
- Checks run: 36 step 8 and 9 tests (12 of them fail on main's code), the full unit suite, a browser walk of every state on fake data in those shapes, the 9 updated screen-check cases all reach their screen.
- NOT verified: a real upload, face check or background removal against the live services; the screen-check pixel comparison (the spec files are not in this repo).

## Phone QA
- Sizes checked: 390x844 and 320x568, in Chromium with touch.
- Walked: pick, move, checking, refused, background removal with Skip, preview, failed save, signed out, saving, step 9, reload, Back to the saved photo. Nothing spills sideways; the main button is on screen without scrolling at both sizes.
- Not verified: a real phone, the Vercel preview (this session cannot reach Vercel), the iPhone picker.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiE5E9HQ9sQeQPjCAFs
