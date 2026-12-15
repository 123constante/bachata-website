# Teacher profile check fix2 handover
- knip: removed `export` from NEW_TEACHER_NOTE, EXISTING_TEACHER_NOTE, PHOTO_ERROR, SAVE_ERROR (no importers); pickerAccessibleName: added the TeacherProfileCheck CityPicker row.
- isolation rule c: no seam existed, so the one-line `resetQueries(['profile-completion'])` is inlined in TeacherProfileCheck.tsx (no dancer-app import, guard untouched); test now spies on resetQueries.
- Could not fix: none. Not verified: CI on GitHub (run locally only, see PR).
