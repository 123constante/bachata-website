# Brief: new event page, fixes carried from reviews of #3102 and #3104

Size: 5 files, 250 lines. Flag `organiserMatchEventPage` (off). With the flag off, DOM, words and saves are unchanged.
Folder: `src/modules/organiser/p3/v2/`. Base: `main` with #3104 merged.

1. **Paused / ended / cancelled one-off has no way back on the new page.** `OneOffBody` renders
   `EndCard oneOff` ("Make it live again") but the new page renders `OneOffRows` only. In `OneOffRows`, when the
   series is not a draft and not live, show the same `EndCard oneOff` wired to the same save. Move `setLife` and its
   error/sheet state into `useOneOffSave` (one copy, both users). The save must send the same command as `OneOffBody`,
   and a refusal shows the error on screen (role="alert").
2. **Archived event shows no status on the new page.** `EventShell.tsx` `pillOf`: add `archived` (grey pill, the
   word from `offStatusWord` in `EndCard.tsx`).
3. **Every tab session sheet** (`EveryBody.tsx` `progDone` / `progRemove`): "Done" on an untouched session sends no
   command and closes the sheet (compare the way `NightBody.tsx` `onDoneNow` does, or compare the built command's
   days with the stored days). A second Done / Remove while a save is in flight sends nothing (same `doneBusy` ref
   pattern as `NightBody.tsx`). Failed save still keeps the sheet and typed input open. Flag off path unchanged.

Tests: one test file under `__tests__/` covering each: paused one-off on the shell sends `series` lifecycle `live`;
`pillOf('archived', false)`; untouched Done sends nothing; double Done sends one command.

Do not touch other files beyond these and the test. Keep `npx vitest run src/modules/organiser/p3`,
`npx tsc --noEmit -p .` and `node scripts/check-knip.mjs` green.
