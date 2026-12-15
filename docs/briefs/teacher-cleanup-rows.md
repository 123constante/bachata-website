# Brief: cleanup, share the teacher row mapper (Website, normal lane, no DB change, no behaviour change)

Repo 123constante/bachata-website. Design: none (pure refactor, no screen changes).

Size: 1 files, 20 lines
Files: app/lib/peopleListRows.trade.ts only (plus its test if one exists).
`loadOtherCityTeacherRows` repeats the body of `loadTeacherRows`: the same `.slice(0, MAX_ROWS).map(...)` building `{name: buildFullName(first_name ?? "", hide_surname ? null : surname), href: /teachers/<entity_id>}`. Extract one private helper `teacherRowsFrom(data)` in the same file and use it in both. Keep both functions' signatures, the switch guard, try/catch and `return []` exactly. Output must be identical.
Rules: no other file, no new exports, no migration, no supabase/**, no workflow edits. Existing tests must pass unchanged. PR body must say "Removed: 0 files, ~6 lines (duplicate map)" and name the grep proof: `git grep -n "buildFullName(t.first_name" -- app` returns one hit after the change. Never merge or approve.
