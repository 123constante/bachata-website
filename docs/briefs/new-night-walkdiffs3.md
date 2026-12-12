# New event walk differences, round 3, plus drafts white page

Repo `123constante/bachata-website`, base `main` (at or after f3967b8e3). Flags `organiserMatchCreate` and `organiserMatchDrafts` stay as they are (off in production); add no flag.
Size: 5 files, under 80 lines.

Use the CSS values below exactly.

## 1. `src/modules/organiser/p3/new/sheetsD.css`
- `.nns-root p { line-height: 1.35; max-width: none; }` (the global `p` rule makes the 13px "why" line 21px; flyer and video sheets are 4-6px too tall).
- `.nns-root .nnd-linkrow .nnd-in { margin: 0; }` (video link row is 3px too tall).
- Change the ticks marker rule to `.nns-root .nnd-ticks li::before { content: "\2713  "; color: rgb(23, 113, 58); font-weight: 800; }` (edit the existing rule, do not add a second one; note the two spaces).
- AI buttons must fade to 0.4, not 0.5: add `.nns-root .nns-sheet .nns-ai button:disabled { opacity: 0.4; }`.

## 2. `src/modules/organiser/p3/r4/r4EventsMatch.css`
After the existing `.p3-theme.p3-frame.r4-look:has(.r4me-plain)` rule add:
`.p3-theme.p3-frame.r4-look:has(.r4me-plain) .r4-main { background: #fff; }`
(`.r4-main` paints #FDFDFD over the white shell; the design is #FFFFFF everywhere).

## 3. Typed video link is not lost on background tap or Escape
`newNightSheets.tsx` + `sheetsD.tsx`. Today only the sheet's own Close tries to add typed, unadded text; the scrim tap and Escape in `NewNightSheets` call `close()` and drop it. Make all three do the same thing for the Video sheet (the sheet hands its `closeSheet` to the host, for example through a ref; while uploading they still do nothing). Also: after removing a link, typing the same link again and closing must try to add it again (reset the "already tried" memory on Remove).

## 4. Tests: `src/modules/organiser/p3/new/__tests__/newNightSheetsD.test.tsx`
Scrim tap and Escape with a typed valid link add it and close; with invalid text the sheet stays open with the error and a second tap closes; remove then retype the same link then Close adds it.

## Done when
CI green. Edit source files over 2 KB with `scripts/safe-edit.py`. Fill the PR body's "Verified on real data" and "Phone QA" blocks honestly.
