# Handover: sweep embedded profile mode

Done: deleted src/lib/embeddedProfile.ts and every consumer's embedded path; deleted the dead classic DJ page
(DJProfile.tsx tail) and the DjTiles parts only it used (kept DjTurntable and DjGig); removed embedded-only tests.
Checks: typecheck 0 errors; knip 566 findings = baseline (PASS); unit tests all pass except 5 in
tests/integrityCouldNotRun.test.ts (fail the same on main); lint: same 6 links fail on main as on this branch; mojibake clean.
Not verified: 390x844 browser walk (planner checks live). Verified on real data: delete only, no data shape changes.
Left: the PR is NOT opened (worker may not use gh); open it from branch claude/sweep-embedded-mode.
