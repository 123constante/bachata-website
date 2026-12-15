# Handover: flag cleanup C2b (peopleChips)
Done: removed `flags.peopleChips` from src/lib/featureFlags.ts; PeopleChips.tsx no longer gates (ON path unchanged); OFF-only test deleted, ON tests stop setting the flag. Regenerated pins on purpose (prod already shows chips): directoryAttendance snapshot (8 cases, only the People-and-places nav added) and venues-london golden (only the nav markup added before the first section).
Left: communityPage.test.tsx mock key untouched (per brief). Vercel env VITE_ENABLE_PEOPLE_CHIPS untouched (orchestrator removes after merge).
Full vitest: 5 files fail, all live-DB contract tests (eventViewCompat, integrityCouldNotRun, latestEvents, occurrenceProgram, publicEventPageLineup) needing network/Supabase; unrelated to this change.
tsc run: 0 errors in branch files.
