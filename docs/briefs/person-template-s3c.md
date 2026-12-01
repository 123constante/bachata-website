# WEBSITE: Person page template S3c -- loading height + classes-state test (switch OFF)

Brief-version: 1
Branch: feat/person-template-s3c

## What main lacks
- extends: a teacher whose card ends as the one-line empty note must load at the SAME height as the loaded note (no 16px jump) -- src/modules/person-page/template/PersonTemplate.tsx
- a tested helper that picks the Next classes state (error only when there is no data) -- grep: classesStateOf

## Files
- src/modules/person-page/template/PersonTemplate.tsx
- src/modules/person-page/template/TeacherCard.tsx
- src/pages/TeacherProfile.tsx
- src/modules/person-page/template/__tests__/views.test.tsx
- docs/handover/person-template-s3b.md

## Context

INVENTORY.md not needed: review nits on screens already in the owner-approved canvas.

Repo 123constante/bachata-website. Branch `feat/person-template-s3c` from origin/main. One PR.
Never run `gh api` (it hangs on a permission prompt). Read files on other branches with
`git fetch origin <branch> && git show FETCH_HEAD:<path>`.

READ FIRST, it is the spec and wins over everything else: `docs/person-page/ARC.md` on main.
The review whose nits this slice closes:
`git fetch origin claude/review-2660-r1 && git show FETCH_HEAD:docs/review/2660-r1.md` (nit A, nit B, section 6).

Design: owner-approved canvas https://claude.ai/artifact/KjwRuYpoby1CdCnhbkdLPN ("Person page template").

Size: 5 files, 400 lines max. Only touch the files you need from the list (TeacherCard.tsx only if the
loader lives there).

## Build

1. **Nit A, Julian loading height.** Today, for a teacher with no styles/details (`card.emptyNote` set),
   the one-line loader sits inside the "Next classes" wrapper (`py-2`), giving 63px while loading vs 47px
   once the empty note shows. Render the one-line loader as a sibling of the empty-note branch, in the SAME
   box as the loaded note (`p.py-3` > 19px bar), e.g. shown when `card.emptyNote && classesState === 'loading'`.
   Loading and loaded must be the same height (12 + 19 + 12). Drop the useless `minHeight: 19` if the bar sets
   its own height. Test it: assert both states use the same wrapper element and classes (not only a minHeight
   value), and that no "Next classes" wrapper is rendered for this shape while loading. Teachers WITH details
   keep heading + one-row skeleton (existing test stays green).
2. **Nit B, classes state.** Extract `classesStateOf({ mounted, isLoading, isError, data })` (pure, exported,
   next to the template code or in TeacherProfile.tsx) and use it in `TeacherTemplatePage`. Table test, at least:
   no data + error = 'error'; data + error = 'loaded'; loading = 'loading'; not mounted = as today.
   Prove it bites: reverting to `isError ? 'error'` must fail a test (say so in the PR).
3. **Handover doc:** in `docs/handover/person-template-s3b.md`, replace the line "PR not opened (gh pr is
   refused in this sandbox)" with "PR #2660 (merged)".

Flag OFF must leave the page exactly as today (the flag-OFF render of TeacherProfile stays byte-identical).
HTML entities in JSX, never raw Unicode punctuation. Colours only from `tokens.ts`. Explicit px, no rem.

No migration, no RPC change, no save path, no admin screen. Switch OFF; prod unchanged.

## Done when

- `npm run test:unit -- template` green; `npx tsc --noEmit -p tsconfig.app.json` 0 errors;
  `npm run lint` links green (say which links are red on main too and not yours); `npm run pre-ship` green.
- One EARLY checkpoint push (`[skip preview]`) once tests pass, then the final push. Never end a turn
  with work unpushed or a background task running.
- PR from `~/.claude/docs/pr-body-template.md` shape with "Verified on real data" block and honest
  "Not verified" (owner checks Julian Mr M on the owner-day preview with both flags ON).
