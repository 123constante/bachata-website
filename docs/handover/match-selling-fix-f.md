# match-selling fix-f handover
Done: guest main sheet class + scoped CSS (tickets-sheet.css, imported by GuestSelling.tsx); raffle scrim via `.p3-scrim:has(> .p3-sheet-match)` in p3.css (no shared Sheet.tsx change, dark mode keeps --scrim); guestSelling test asserts class on/off.
Why Done was orange: the sheet had no pm-sheet class, so people.css:36 never matched.
Left: title offset (6.5px) unmeasured; browser walk at 390x844 not run.
tsc run on HEAD: 0 errors in branch files. p3 vitest: 405 files pass. Not run: browser walk, pre-ship.
f2: tiles margin-top 8px -> -2px (tickets-sheet.css:25); pm-sheet body is a 10px-gap grid, no margin collapse, so total switch-row-to-tiles space is 8px not 18px.
