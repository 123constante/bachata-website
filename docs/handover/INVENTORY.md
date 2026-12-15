# INVENTORY: teacher profile check (fix2a)

File: src/modules/areas/teacherProfileCheck/TeacherProfileCheck.tsx

| # | Item | Where | Covered by |
|---|------|-------|-----------|
| 1 | Note, new teacher (more than one missing) | NEW_TEACHER_NOTE, Form note line | existing test "incomplete: ... exact" |
| 2 | Note, one missing: avatar_url | EXISTING_TEACHER_ASK / existingTeacherNote | test each-field + photo test |
| 3 | Note, one missing: based_city_id | same | test each-field |
| 4 | Note, one missing: first_name | same | test each-field |
| 5 | Note, one missing: dance_role | same | test each-field |
| 6 | Teaching role on complete profile, switch on | TeacherAreaWithCheck effect | F1 tests (once, re-render) |
| 7 | Same, switch off | same | F1 test never called |
| 8 | Same, check was shown (incomplete) | checkShown ref | F1 test not called; save() tests call once |
| 9 | save() path calls role RPC | Form.save | existing switch-on tests (unchanged) |
| 10 | Testids teacher-check, -saved, -listing-notice | unchanged | existing tests |

GAPs: none. Coverage: 10 of 10 covered.
