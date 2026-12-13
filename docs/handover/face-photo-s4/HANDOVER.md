# face-photo s4 handover (dt_fdca15b21745)

Branch `claude/face-photo-s4` from `main` b518c17. PR: NOT opened (worker told never to run `gh api`; plain git only).
Open it from https://github.com/123constante/bachata-website/pull/new/claude/face-photo-s4 with the body below. Do not merge.

Inventory: `docs/handover/face-photo-s4/INVENTORY.md` (8 in-screen save/leave controls, all 8 wait with the flag on, all 8 tested).

## PR body

face-photo slice 4: the last three screens wait for the photo check (flag `facePhoto` ON only; flag OFF exactly as main).

1. Dancer4 inside FinishProfile: `Dancer4Flow` gets optional `onPhotoBusyChange`; FinishProfile passes `setPhotoBusy` (flag on), so the shell's settings link goes inert like it already does in form mode. Unmount resets busy to false.
2. `FinishYourPage`: Back on the photo step is disabled while the photo is busy (flag on).
3. Join `AboutStep`: passes `onBusyChange` (flag on); Continue is disabled and Enter does not submit while busy. Its parents (JoinPage/StepFrame/Strip/Progress) hold no other control.
4. Tests in `AvatarUpload.busy.test.tsx`: 3 new flag-on cases (each fails on main: run with the source changes stashed, 3 failed / 16 passed) + 3 flag-off cases.

No new screens, copy or styles.

## Verified on real data
- Shapes surveyed: none. The change gates controls on a local UI state (photo check running); no data shape decides it. No Supabase query was run.
- Checks run: vitest `AvatarUpload.busy.test.tsx` + `areas/teacher/finish` (39/39 pass); new flag-on tests fail on main (3/3); `tsc --noEmit -p .` on 5ef2d46: 0 errors (whole project); `check:mojibake` clean; eslint on the 5 touched files: 0 errors (1 pre-existing warning in FinishYourPage.tsx); `/code-review` one round (low): no findings.
- NOT verified: `npm run knip` (no such script or binary in this repo); `npm run pre-ship` and the full CI job list were not run locally; PR checks not seen (no PR opened); no prod data survey.

## Phone QA
- Sizes checked: 390x844 not walked (no browser walk this run).
- Walked: none; jsdom tests only.
- Not verified: real phone or browser walk of the three screens with a slow face check; GlobalLayout header/nav and RoleAreaPage tabs stay live by design (out of brief, as in slice 2).

## Report
- tsc run on 5ef2d46: 0 errors in branch files.
- Head SHA: see `git log -1 origin/claude/face-photo-s4` (the done-signal commit, which only adds this file).
