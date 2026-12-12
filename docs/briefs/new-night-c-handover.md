# new-night-c handover
Done: SheetSession.tsx, SheetPlace.tsx, sheetsC.css, registered `session` and `place` in newNightSheets.tsx, 11 tests (newNightSheetsC.test.tsx).
Behaviour: Add it appends one session (untouched blank sessions are replaced); empty end allowed; start required. Place: chooser then existing VenueAddSheet; pick writes draft.venue.
Left: editing an existing session (SheetId has no index); browser walk at 390x844; PR body (INVENTORY, Verified/Phone QA) and body check scripts; PeopleGroup styling not re-skinned to the mockup; venue chooser choice does not prefill the flow.
tsc run on this branch: 0 errors in branch files.
