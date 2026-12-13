# face-photo s4 handover (dt_fdca15b21745, fix 1 dt_56b36c33e996)

Branch `claude/face-photo-s4` from `main` b518c17. PR: website#3126. Fix 1 (review 3126 r1 BLOCK) pushed on the same branch; replace the PR body with the one below. Do not merge.
Review nit 1 (title): this worker cannot edit the PR (plain git only). Suggested title: `face-photo slice 4: the last screens and the teacher area wait while a photo is checked (flag on)`.

Inventory: `docs/handover/face-photo-s4/INVENTORY.md` (14 in-screen controls; the 12 that save or leave wait with the flag on, all 12 tested).

## PR body

face-photo slice 4: the last screens and the teacher area wait while a photo is checked (flag `facePhoto` ON only; flag OFF exactly as main).

1. Dancer4 inside FinishProfile: `Dancer4Flow` gets optional `onPhotoBusyChange`; FinishProfile passes `setPhotoBusy` (flag on), so the shell's settings link goes inert like it already does in form mode. Unmount resets busy to false.
2. `FinishYourPage`: Back on the photo step is disabled while the photo is busy (flag on).
3. Join `AboutStep`: passes `onBusyChange` (flag on); Continue is disabled and Enter does not submit while busy. Its parents (JoinPage/StepFrame/Strip/Progress) hold no other control.
4. Fix 1 (review r1 blocker): `FinishYourPage` reports busy upward with optional `onPhotoBusyChange` (released on unmount); `RoleAreaPage` passes it with the flag on only. While busy, the teacher area body's leave controls wait: "Edit details" (PrimaryButton and quiet-link forms, and the one in `TeacherShareCard`) are disabled; line-up event links (`lineup-row`) get `aria-disabled`, `tabIndex -1` and a prevented click (React 18.3: no `inert` prop). Site header, area back link and area tabs stay live (accepted). DJ area never renders `FinishYourPage`, so it never holds.
5. Tests: `AvatarUpload.busy.test.tsx` (slice 4 cases + new `Dancer4Flow` unmount-release test, review nit 2) and new `src/modules/areas/__tests__/roleAreaPhotoBusy.test.tsx` (RoleAreaPage teacher, flag on: each of the 5 control forms is inert during the check and leaves after it ends; flag off: Edit details and line-up link leave at once). Against the unfixed code: 5 failed / 2 passed (the 2 are the flag-off cases).

No new screens, copy or styles.

## Verified on real data
- Shapes surveyed: none. The change gates controls on a local UI state (photo check running); no data shape decides it. Line-up shapes covered by fixtures: row with slug (link) and without slug (no link, share card Edit details). No Supabase query was run.
- Checks run on fc75f73: vitest `src/modules/areas` + `AvatarUpload.busy.test.tsx`: 20 files, 338/338 pass; new RoleAreaPage tests fail on unfixed code (5/5 flag-on); `tsc --noEmit -p .`: 0 errors (whole project); `check:mojibake` clean; eslint on the 6 touched files: 0 errors (warnings all pre-existing react-refresh ones); `/code-review` one round (low) on the fix-1 diff: no findings.
- NOT verified: `npm run pre-ship` and the full CI job list not run locally; PR checks for the new head not seen (no `gh` access); no prod data survey; Dancer4 unmount test not run against code without the cleanup.

## Phone QA
- Sizes checked: 390x844 not walked (no browser walk this run).
- Walked: none; jsdom tests only.
- Not verified: real phone or browser walk with a slow face check; disabled Edit details shows the existing PrimaryButton disabled look (opacity 60); the quiet link and share-card button have no disabled style (no new styles per brief), and a held line-up link looks unchanged.

## Report
- tsc run on fc75f73: 0 errors in branch files.
- Head SHA: see `git log -1 origin/claude/face-photo-s4` (the done-signal commit, which only changes the two handover docs).
