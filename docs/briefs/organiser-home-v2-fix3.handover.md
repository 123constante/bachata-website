# Handover: organiser-home-v2-fix3

Done: Home v2 no longer says "Add your first night" / "No nights yet." to an organiser who has run a night.
- `r4HomeV2Model.ts`: new optional input `hadPast` (the Events tab's Past nights, `r4EventsOf(rows, today).past`), or any past night in `nights`. Then face 'none' reads "Add your next night" / "No nights coming up." (`V2_COPY.emptyNext`). Same empty line on the 'after' face with no upcoming list.
- `R4HomeV2.tsx` passes `hadPast`. The screen filters past nights out before the model, so the model could not see them before.
- Draft-only: stays "Add your first night" (a draft is not in Past nights, so they have never run a night). Choice made from the Events model, not from prod data.
- Tests: 4 model rows + 1 render row; render fixture got a `status` (real rows always have one).

Results: `vitest run src/modules/organiser` 469 files passed; the 1 failing file (r4HomeV2.matrix.test.tsx, 11 tests) was my fixture gap, fixed; `p3/r4` re-run 27 files / 421 tests green. tsc: 0 errors. check:mojibake clean.

Not verified: no 390x844 browser walk; no prod shape survey (Supabase read not run); the full organiser suite was not re-run after the fixture fix (only p3/r4); no PR checks seen; flag stays off.
