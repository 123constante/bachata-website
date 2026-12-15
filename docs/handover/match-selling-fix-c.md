# match-selling fix C3 handover
Done: (1) tickets-sheet.css: scoped rule `.ev2-sheet.pm-sheet.tk-sheet .ev2-sheet-panel .flab + .fld { margin-top: 3px; }` overrides people.css:32 (-7px) for the matched tickets sheet only; people.css untouched. (2) `shortNightDate` now delegates to the existing `shortDay` (always "Fri 18 Sep", never "Sept"); new test for September.
Tests: matchSellingPrice.test.tsx 8 pass.
Not verified: 390x844 browser walk, pre-ship, CI.
