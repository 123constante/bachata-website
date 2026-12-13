# face-photo s6: inventory of the photo step's exits (flag `facePhoto` ON)

`PhotoStep` lives in `src/modules/organiser/p3/onboarding/PersonFlow.tsx`, rendered by
`PersonScreens` when `step === 'photo'`. Parents of `PersonScreens`: `PersonFlow` (route
`/account/p3/you/details`) and `OnboardingFlow` (full onboarding, keyed `person-<step>`).

| # | Way out / save / re-pick | Where | While the check runs | While the upload runs |
|---|---|---|---|---|
| 1 | "Take a photo" button | PhotoStep | disabled | disabled (label "Uploading&hellip;", as today) |
| 2 | "Choose from gallery" button | PhotoStep | disabled | disabled |
| 3 | A second file change event on either hidden input (e.g. a double pick) | PhotoStep `onFaceFile` | ignored (`runningRef`) | ignored |
| 4 | "Continue" (foot) | PersonScreens `continueStep` | aria-disabled, label "Checking your photo&hellip;"; click returns without saving | aria-disabled, label as today; click returns without saving |
| 5 | Double tap on Continue | same | nothing saved | nothing saved |
| 6 | Enter key | not wired on the photo step (only name / djgenres / years inputs) | n/a | n/a |
| 7 | "Skip for now" | not shown on the photo step (only langs / about) | n/a | n/a |
| 8 | Back button (ObShell) | PersonScreens `back` &rarr; previous step, or `onExit` if photo is the path's first step | PhotoStep unmounts: verdict ignored, no upload, parent busy released | PhotoStep unmounts: uploaded URL ignored (no `onUrl`), parent busy released |
| 9 | Escape key (ObShell window keydown) | `escape` &rarr; no sheet on this step &rarr; `back` | as 8 | as 8 |
| 10 | PersonFlow parent: `onExit` / `onDone` &rarr; navigate to `/account/p3/you` | PersonFlow | whole tree unmounts: as 8 | as 8 |
| 11 | OnboardingFlow parent: Back from the first person step goes to a page step / Review (`onExit`), new stage remounts by key | OnboardingFlow | as 8 | as 8 |
| 12 | Browser back / route change | router | unmount: as 8 | as 8 |
| 13 | Refusal box "Think this is wrong? Message us" (2nd refusal on) | FaceRefusal | n/a (box gone when a check starts) | n/a |

Object URLs: one per refused file, revoked when the next check starts and on unmount.

Coverage: 13 ways listed; 11 apply while a check or upload runs (rows 1-5, 8-12), all handled;
tested directly: 1, 2, 4, 5, 8 (check), 9 (upload). Rows 10-12 share the unmount path of row 8.
