## Summary

Asks for a photo at sign-in (cream release 2). Someone with no profile photo is asked to add one. Someone whose photo still has its background is asked once to take a new one. The ask is behind the switch `signinPhotoAsk` (`VITE_ENABLE_SIGNIN_PHOTO_ASK`), off by default.

**Needs the orchestrator before merge:** the dancer-area isolation check is red on one file, `src/modules/raffle-win/profile/PhotoStep.tsx`. The fix brief (decision 3) asks for that edit, but the file is not in `scripts/dancer-area-isolation-allowlist.json`, and that list says a new entry is the orchestrator's decision. Adding the file to `seams`, with a reason, turns the check green.

**Order:** admin PR #3952 (three database functions) goes to production before the switch is turned on. Until then every ask is today's landing and every note is ignored.

### Not behind the switch
- Every uploaded profile photo notes whether its background was removed (`note_my_photo_background_v1`) before its address is used: profile pages, dancer app, sign-up, teacher journey, old-photo sheet, organiser sign-up, raffle winner. A refused, missing or failed note changes nothing. A slow one holds the photo 2.5 seconds at most.
- P988 (real, fixed): a saved photo whose file no longer loads shows the first letter in `CreamMusts`, not a broken picture.
- P989 (real, fixed): at the day's limit the off button says "Upload photo", the same words as the line above it.

### Reverted
- P987: "Move the photo" has one button again on pages with their own heading. No spec case covers that step; the drawing's code (`screens/Signup.tsx`) shows only "Use this photo".

### Found and fixed in this round
- The sentence under each title sat 8px too high with the wrong line height.
- "Add a photo to continue." showed beside "Carry on".
- Two type errors in the teacher journey, hidden because `tsc -p .` checks no files here. `tsc -p tsconfig.app.json` does.
- From the independent review: a ticket buyer coming from an event's own address could still be stopped for a photo; a slow read could lead to a second photo screen; "Already listed?" then Continue could reorder the screens.

## Tap table
| Button | Destination | Source |
|---|---|---|
| Add your photo, Upload photo | photo step, then where they were heading | prototype |
| Add your photo, My tickets | My tickets | prototype |
| Add your photo tomorrow, Carry on | where they were heading, or the calendar if that page would send them back | prototype |
| Add your photo tomorrow, My tickets | My tickets | prototype |
| Take a new photo, Upload photo | photo step | prototype |
| Take a new photo, Not now | answer kept, then as Carry on | prototype |

"My tickets" is hidden while public ticketing is off.

## Six situations
| Situation | What happens | Test |
|---|---|---|
| Signed out | sign-in first, then the same rules | `photoAsk.test.tsx` "signed out: sign-in first" |
| No signal | the ask read fails: today's landing. On the photo step: "Carry on" | `AuthCallback.photoAsk.test.tsx` "offline"; `photoAsk.test.tsx` "offline" |
| Reload or Back | no loop, no second ask in the same sign-in, old photo untouched | "once per sign-in", "a reload stays on the photo step", "Back returns to the ask" |
| Second save | buttons locked while it runs | "a double tap is one call" |
| Account type | same for dancer, teacher, DJ and organiser person; 22 destinations skipped for both asks | "the same for a ...", "heading to ..." |
| Off or not loaded | exactly today, nothing read | "switch off: exactly today", "the function is not there yet" |

## Build rules
| Rule | Test |
|---|---|
| 1 Saves: busy lock, held first request, one write | `photoAsk.test.tsx` "only Not now tells the server, and once"; `photoStep.test.tsx` "b: a double tap" |
| 2 Merge, erase, delete | n/a |
| 3 Loading, error, offline | `photoAsk.test.tsx` "a send that fails", "offline", "the call never answers" |
| 4 Empty, null, past, over 100 rows | `signinPhotoAsk.test.ts` "what is read". Past and over 100: n/a, no lists |
| 5 Changed function or word: every caller | `send` now gets the background: notes tested in `AvatarUpload`, `OldPhotoSheet`, `photoAsk` (dancer app), organiser `photoStep`, raffle `photoStep` |
| 6 Typed input survives | n/a, nothing is typed. The chosen photo survives a failed send: raffle `photoStep` "c, m" |
| 7 Changed guard: ways past it go red | `AuthCallback.photoAsk.test.tsx` "heading to ..." and "a ticket buyer on an event address" |

## CI steps run locally
| Job | Result |
|---|---|
| unit: full suite | 50,316 passed, 18 failed in 5 files (4 live-database contract tests and `integrityCouldNotRun`). The same 18 fail on clean `main` here |
| unit: hook lint | pass |
| dancer-area isolation | **red**, one file, see above. Self-test passes |
| typecheck | `tsc` 0 errors. RPC typing and wall-clock brand fail here, with output identical on clean `main` |
| knip | pass |
| architecture guard | pass, except three steps with output identical on clean `main`: runtime architecture, image attributes (strict), P3 refusal reasons (cannot run) |
| perf budget | build and chunk cycles pass. Bundle budget, first-load count and lazy route CSS fail or cannot measure here, with the same output on a clean `main` build |
| phone suite, e2e smoke, Lighthouse | not run |

## Verified on real data
- Shapes surveyed: read-only counts on production. 22 claimed dancer profiles, all with a photo: 21 with name, city and role, 1 missing one of them, 3 of the 22 archived. 296 accounts have no dancer profile, so they are never asked. No claimed profile has an empty photo today, so "Add your photo" has no one to show to yet.
- Checks run: table tests for each account state against each destination, with the switch on and off; the new bug-fix tests fail on the unfixed code; browser walk with made-up data in those shapes.
- NOT verified: the three database functions. They are absent from production, as expected, and this session has no access to the admin repo, so names and answers were checked only against the brief. How many photos still have a background is unknown until they exist. Nothing was tried with a real account.

## Phone QA
- Sizes checked: 390x844 and 320x568
- Walked: all three screens measured against their spec cases, 18 of 18 elements (`docs/handover/cream2-signin-inventory.md`); every button; upload, note, save, then on; reload; offline; a failed send; no sideways spill at either size.
- Not verified: a real phone; the preview. The photo step was compared with its spec picture by eye, not measured (same layout and words; no "4 of 7" counter, this is not the sign-up). Title letters are narrower than in the drawing (308px against about 333px), from the font setting release 1 already uses.

Preview: Vercel builds one for this branch; its address was not available to this session.

Undo: turn the switch off, or revert this PR. No SQL here.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiBZUvvZ8hZX5TAXsD4
