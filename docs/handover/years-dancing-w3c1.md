# years-dancing W3c-1 handover

Done: ladder copied to `src/components/years/`; `makeYearsLadderStep` in stepKinds; registry `dance_started_year` uses it behind `flags.yearsLadder` (read at render, OFF = typed step); `ProfileWizardYears.test.tsx` (12 tests: patch tests + flag OFF, failed save, double tap, junk 1949/2099/abc, required no Skip, optional Skip sends nothing, untouched stored year sends nothing).
Left: nothing in scope. Printers (W4d) and dancer-app dedupe out of scope.

Verified: `npx vitest run src/modules/organiser/wizard` 118/118 pass; `check-dancer-area-isolation` OK; `check:mojibake` clean.
tsc (`tsc -p tsconfig.app.json --noEmit`): 0 errors in branch files (25 repo-wide, pre-existing).
Not verified: `check-years-dancing-formatter` FAILS on main already at EditScreen.tsx:464 (not mine, dancer-app untouched); 390x844 browser walk; real-data shape survey (Supabase not queried); full `pre-ship`.
