# New event: walk differences (round 2) and one draft-save fix

Size: 5 files, 60 lines

New branch `claude/new-night-diffs2` from `main` (bdba18102). Flag `organiserMatchCreate` stays off. Max 5 files, 150 changed lines.
All paths are under `src/modules/organiser/p3/new/`. Use the exact values below; do not change anything else.

## sheetsC.css
1. Replace `.nns-root .nnc-back { min-height: 44px; font-size: 15px; }` with `.nns-root .nns-link.nnc-back { height: 40px; min-height: 40px; font-size: 15px; }`
2. Add `.nns-root .nnc-in::placeholder { color: rgb(117, 117, 117); opacity: 1; }`
3. Add (Teachers block; the `!important` beats the inline style in PeopleGroup, which must not be edited):
```css
.nns-root .nnc-people { gap: 0; }
.nns-root .nnc-people .flab { font-size: 12px; font-weight: 400; color: rgb(107, 95, 87); }
.nns-root .nnc-people .chipsw:has(> .hint:only-child) { display: none; }
.nns-root .nnc-people button[aria-label$=" add"] { height: 48px; min-height: 48px !important; margin-top: 8px; padding: 0 !important; border: 1px dashed rgb(217, 183, 163) !important; border-radius: 16px !important; background: transparent !important; color: rgb(185, 72, 26) !important; font-size: 15px !important; font-weight: 700; text-align: center !important; }
```
Leave the `.nnc-in` font size at 16px (owner decision 2026-12-12: no iPhone zoom).

## sheetsD.css
1. `.nnd-ticks`: `margin: 0; padding: 0; list-style: none; font-size: 15px; font-weight: 600;`
2. Add `.nns-root .nnd-ticks li::before { content: "\2713\00a0"; color: rgb(23, 113, 58); }`
3. Add `.nns-root .nnd-pics > .nnd-add:only-child { grid-column: span 2; }`
4. Add `.nns-root .nnd-in::placeholder { color: rgb(117, 117, 117); opacity: 1; }`

## sheetsD.tsx
1. Tickets sheet: delete the bottom "Done" button. Close stays.
2. Video link placeholder: `Or paste a YouTube link`.
3. Video hint: `...or a short clip up to 50 MB.` (only the word "video" becomes "clip").
4. Video sheet: delete the "Done" button (the frozen design has none). Every change is kept at once: a successful Add and every Remove write `videoUrls` with `commit`, as an upload already does (P424). Then `dirty` and `done` go. Text typed in the link box but never added: Close must not lose it silently. When the box holds non-empty text, the first Close tap does not close; it tries to add the link (invalid link: show the existing error and keep the sheet open). A second Close tap with the same text closes.
The flyer sheet "Done" stays.

## useCreateSave.ts
Both `savePlan` calls: `sessionsLanded: done.current.has('sessions')` instead of `landedCmd.current.has('sessions')`. Reason: after a failed sessions send `landedCmd` is cleared, so "every session removed" is then never sent and the server keeps the old programme.

## Tests
In `__tests__/newNightSheetsD.test.tsx`: replace Done taps on Tickets and Video with Close; add: Add writes the link at once; Remove writes at once; typed invalid text then Close keeps the sheet open with the error; in the same file or an existing save test, programme lands, edit send fails, all sessions removed: the empty programme is sent (write first, see it fail). If that test needs a sixth file, put it in `__tests__/resendChangedSteps.test.tsx` instead of `newNightSheetsD.test.tsx` only if the Done taps allow; otherwise skip it and say so in the PR body.

## Notes
- Open PR #3075 also edits `useCreateSave.ts`. Keep your change to the two lines so it rebases cleanly.
- PR body: use the repo template, including the save-behaviour change (Video saves on Add/Remove).
