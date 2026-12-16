# Handover: face-photo2 s5 (old-photo sheet)

Ticket dt_15d236569bf3. Branch `claude/face-photo2-s5` from main 9379663. Brief
`brief/face-photo2-s5:docs/briefs/BRIEF-face-photo2-s5.md` (blob 810850b). Specs 23-27 from
`brief/face-photo2-s2:docs/design/face-photo2/`, copy taken from the design artifact.

## What shipped

- `src/components/profile/oldPhotoSheetModel.ts`: the excluded-route list, the show rule, the
  once-per-visit mark (sessionStorage, memory fallback), the reads (`get_my_photo_flag_v1`, then
  `my_dancer_edit_v1` only when flagged) and the save (`save_my_dancer_profile_v2 {avatar_url}`).
- `src/components/profile/OldPhotoSheet.tsx`: the bottom sheet, states sheet / checking / zoom /
  refused / saving / failed. It reuses `frameFacePhoto`, `ZoomConfirm`, `FaceRefusal` + `frameWords`,
  `useFaceRefusal`, `uploadToR2` and `validateImageFile`. A refused photo never uploads. A zoom
  uploads only the confirmed square. Try again reuses the uploaded URL when only the save failed.
- `src/components/AppChrome.tsx`: lazy mount, only when signed in (not anonymous), `flags.facePhoto2`
  is on and the page is not a focus path. With the flag off, no chunk loads and no request is sent.
- Tests: `src/components/profile/__tests__/OldPhotoSheet.facePhoto2.test.tsx` (58 tests).

## Things the next person should know

- **The RPC signature is not what the brief assumed.** On prod, `get_my_photo_flag_v1()` takes no
  arguments and returns only `{ flagged: boolean }`. It is not in the generated types, so it is
  called through `rpcLoose`. The server already applies the "flag photo_url = dancer_profiles.avatar_url" rule.
  The client also requires a non-empty avatar, and if a future version returns `photo_url`, the
  client compares it with the avatar too.
- **Prod has zero rows in `profile_photo_flags` today**, so nobody sees the sheet yet even with the
  flag on.
- **Excluded routes** (no sheet): /auth*, /finish-profile, /app/welcome, /app/me/photo, /app/me/edit,
  /claim/*, /join/*, /invite*, /raffle/win|door/*, /start-organiser, /door/join*, /account/t,
  /account/dj, */you/details, /account/p3/start, /account/new|continue|restore|deleted and
  /account/settings/delete. Leaving for one of these closes the sheet for the rest of the visit. A
  check or save that is still running is only hidden; it finishes, then the sheet closes.
- Escape works like "Not now", except while a check or save is running.
- A pick error (wrong type, too big, upload error during the check) shows inline in the sheet's red
  error style. A toast would be drawn under the overlay.
- When the check says ok, the sheet shows "Saving your photo&hellip;" while the upload and save run.
  The specs have no screen for this, so it reuses spec 24's look with the buttons off.
- Size: 4 source files, about 730 lines. That is over the brief's 400 because the test file alone
  is 370 lines. The component and model together are about 350.
- `FacePhotoParts.tsx` was not edited (the refusal and help-link styling is a separate follow-up).
- Review: one `/code-review` round (medium). It found 3 issues, all fixed: the pick-error toast was
  hidden under the overlay, the route list was missing pages, and the sheet did not close on a route
  change or on Escape.

## PR body

### Summary

flags.facePhoto2: a "Time for a new photo" bottom sheet (specs 23-27). It opens once per visit on
signed-in pages while an open admin "not a portrait" flag is on the photo that is still up. It reuses
the face-photo2 frame check, ZoomConfirm and upload. A refused photo never uploads, and only the
confirmed square saves. After a good save the sheet closes and does not come back. With the flag
off, nothing loads and nothing is requested.

## Verified on real data

- **Shapes surveyed** (read-only, prod `stsdtacfauprzrdebmzg`): the definition of
  `get_my_photo_flag_v1` (no arguments, returns `{flagged}`, and requires an open admin
  `not_a_portrait` flag whose photo_url equals the trimmed avatar_url). `profile_photo_flags` grouped
  by source x reason x open x photo-matches x null photo: **0 rows**, so no live person meets the
  sheet today. Read shape of `my_dancer_edit_v1` (avatar_url) and write key of
  `save_my_dancer_profile_v2` (avatar_url), taken from the existing callers.
- **Checks run**: vitest, the new file (58 tests: every state, flag off, photo_url mismatch, not
  flagged, read failure, signed out, anonymous, excluded routes, once per visit, a stale or unmounted
  check ignored, Not now off while checking and saving, Try again keeps the photo, Escape, leaving for
  an excluded route); `src/components` plus the AppChrome client tests and the guard tests (86 files,
  1796 tests, green); `tsc -p tsconfig.app.json` (no errors in the touched files); eslint on the
  touched files (clean); `check-mojibake` (clean); `npm run lint`: 6 links are red, and the same 6
  are red on main (onboarding-write-doors, no-social-word, architecture, rpc-typing, wallclock-brand,
  journey-grid). None of them name a file this PR touches.
- **NOT verified**: a real flagged account end to end (prod has no flag rows). The real MediaPipe
  check inside the sheet (the walk stubbed `frameFacePhoto` and `uploadToR2`; both are the same code
  that AvatarUpload already ships). The real R2 upload and the real save RPC from this screen.
- **`npm run pre-ship`: FAILED here, and none of the failures are in this PR's files.** Its
  eslint on the 4 shipped files: 0 errors. It is red for these reasons:
  - The 6 lint links above.
  - `check:bundle-budget`: perf-budgets.json names `src/modules/dancer-app/dancer-app.tsx`, which is not in the manifest.
  - `check:chunk-cycles`: lib-account <-> lib-event-rules.
  - `check:first-load-requests` could not measure (no prerendered index.html).
  - 17 unit tests in 5 files: network contract tests (`fetch failed`, no Supabase from the sandbox)
    and `tests/integrityCouldNotRun.test.ts` (the safe-write TS-helper fixtures).
  I built origin/main in a worktree: bundle-budget and chunk-cycles fail there identically, and
  the 6 lint links are red on main too.

## Phone QA

- **Sizes checked: 390x844**
- **Walked**: a temporary Vite harness rendered the real `OldPhotoSheet` over a dummy page, with
  Supabase RPCs answered by route interception. States walked: 23 sheet, 24 checking, 25 zoom,
  26 refused, 27 did not save, a good save closing the sheet, and Not now. Sheet heights match the
  specs (343 / 358 / 293 px for 24 / 25 / 26; 27 is 378 against the spec's 399, because the error
  line fits on one line at the real 326 px width). Every button is 48 px tall. There is no
  horizontal overflow.
- **Not verified**: a real phone, iOS safe-area at the bottom inset, a dancer photo in place of the
  placeholder image, and the sheet over real pages such as /app/home.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiCXcbcnp1yr5cWPHyn
