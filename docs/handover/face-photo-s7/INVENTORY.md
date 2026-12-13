# face-photo s7 inventory: every way to leave, save or pick again on the raffle photo step

File: `src/modules/raffle-win/profile/PhotoStep.tsx` (flag `facePhoto` ON). "While checking" = between the
pick and the `checkFacePhoto` answer.

| # | Control | Owner | Does normally | While checking (flag on) | Test |
|---|---|---|---|---|---|
| 1 | Back arrow, first step | `ProfileStep` -> `chrome.onBackToPick` -> `RaffleWin` `setStep('pick')` | unmounts `ProfileSteps` | enabled; unmount = answer ignored, no cut-out, no upload, no state change; refused-photo and cut-out object URLs revoked | `leaving during the check...` |
| 2 | Back arrow, later step | `ProfileStep` -> `chrome.onBack` (`ProfileSteps`) | previous step, unmounts `PhotoStep` | same as 1 | same |
| 3 | Continue | `ProfileStep` footer -> `ProfileSteps.next` (save_my_dancer_profile_v2) | saves `avatar_url`, next step | disabled, reads "Checking your photo&hellip;" (new opt-in `continueLabel` prop) | `while checking...` |
| 4 | Take a photo / Retake photo | `PhotoStep` | opens camera input | disabled | `while checking...` |
| 5 | Choose from library / Choose another | `PhotoStep` | opens library input | disabled | `while checking...` |
| 6 | Camera file input `photo-camera` | `PhotoStep` | `pickFace` | a 2nd change is dropped by `lockRef`: one check, at most one upload | `a double pick...` |
| 7 | Library file input `photo-library` | `PhotoStep` | `pickFace` | same as 6 | `a double pick...` |
| 8 | Cut-out "Try again" | `CutoutPreview` | drops the cut-out | disabled (`busy`) | covered by `busy` (same prop as 4/5) |
| 9 | Cut-out "Use this photo" | `CutoutPreview` | uploads the cut-out | disabled (`busy`) | same |
| 10 | "Think this is wrong? Message us" | `FaceRefusal` (2nd refusal on) | WhatsApp link, new tab | not shown: the box goes when the next check starts | `second refusal...` |
| 11 | Leaving the page (browser back, tab close, `RaffleWin` navigate) | outside | unmounts everything | same as 1 | `leaving during the check...` |

Flag OFF: all rows behave exactly as main (`pick`, `hasFace` path, plain "Continue"). Tests: `PhotoStep flag off`.

Coverage: 11 of 11 exits/saves/picks inventoried, 11 handled, 9 with a direct test, 2 (rows 8, 9) through the shared `busy` disable.
