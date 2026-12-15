# BRIEF: fix three red CI checks on Profile check in teacher area (S2b fix2, Website repo)

Branch: claude/teacher-profile-check-web (same branch, same PR #3261). Switch VITE_ENABLE_TEACHER_PROFILE_CHECK stays OFF. Model: Sonnet.
Size: 3 files, 40 lines
Design: none (ci fixes, no screen change)

## Why
Independent review r2 of PR #3261 passed the code, but CI at head d65be8cb87bb0af46ab39415ac69bfb1bdd19dee is red on three checks. Nothing else changes: no behaviour change, no copy change.

## Fix
1. knip: src/modules/areas/teacherProfileCheck/TeacherProfileCheck.tsx exports four constants that nothing imports: NEW_TEACHER_NOTE, EXISTING_TEACHER_NOTE, PHOTO_ERROR, SAVE_ERROR. Remove the word `export` from each. If a test file imports one, leave that one exported and run `node scripts/check-knip.mjs` mentally against it: only unused exports may lose `export`.
2. unit (pickerAccessibleName): src/components/ui/__tests__/pickerAccessibleName.test.tsx, the completeness test expects every `<CityPicker` in src to be a row of the ROWS table. TeacherProfileCheck.tsx has a CityPicker with aria-label="City". Add a row `{ file: 'src/modules/areas/teacherProfileCheck/TeacherProfileCheck.tsx', picker: 'CityPicker', ariaLabel: 'City' }` next to the FinishYourPage row.
3. dancer-area-isolation (rule c): TeacherProfileCheck.tsx imports "@/modules/dancer-app/api/useMyDancerEdit" from the dancer-app module and is not a seam file. Read scripts/check-dancer-area-isolation.mjs (RULES at the top) and briefs/dancer-rebuild-INTERFACE.md section 5. Choose the smallest compliant fix: a seam file the teacher area may import, or the same re-export path other areas/* files already use for this hook (grep how src/modules/areas/teacher/finish/FinishYourPage.tsx and other areas files get at dancer data). Prefer reusing an existing seam over editing the guard script. If the only fix is to add TeacherProfileCheck.tsx to the seam list in the guard script, STOP and say so in the handover instead of editing the guard.

## Done when
Push once to claude/teacher-profile-check-web. Never merge or approve. Write docs/handover/teacher-profile-check-fix2-HANDOVER.md (3 lines: what changed per check, and which check you could not fix). Final commit subject ends with [worker-done <ticket>].
