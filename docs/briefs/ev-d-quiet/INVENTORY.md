# ev-d-quiet inventory (4 of 4 covered)
1. saveNow.ts + OnSave type (WhenSheet.tsx): `quiet?: boolean`, a quiet success shows no toast. Done.
2. NightChanged.tsx NightUndo: both onSave calls pass `{ noUndo: true, quiet: true }`. Done.
3. OneOffBody.tsx OneOffRows: WhenSheet onSave passes `quiet: true` only when flag organiserMatchEventPage and series live; merged with sheet opts. Done.
4. nightChanged.css: `.ev2-sheet.nc .ev2-sheet-panel { gap: 10px }`; 3 classes beat v2.css `.ev2-sheet .ev2-sheet-panel` (2 classes), so it wins. Done.
