# Handover: new-night-c fix1 (PR #3064)

Done (SheetSession.tsx, newNightSheetsC.test.tsx): refused sessions never enter the draft (everyAdd check, reason shown, typed values kept; end required, "Add the end time."); "Add it" only replaces rows with every field empty/default; Party gets the DJ picker; Level is one pick.
Tests: new cases fail on old code (7), all 713 p3/new tests pass. tsc: 0 errors in p3/new. check:mojibake clean.
Left: listing/editing added sessions, place buttons (later brief). Flag organiserMatchCreate stays off.
Not verified: browser walk at 390x844, PR body checks, full CI.
Fix 2: the blank starting row of any type (Party on One date/Monthly, both on Class-then-party) is now replaced by "Add it" (untouched no longer requires type class); 3 new tests fail on old code, 716 p3/new pass.
