# WEBSITE: Person page template S2b -- view fixes (switch OFF)

Brief-version: 2
Branch: feat/person-template-s2b

## What main lacks
- extends: the teacher card must hold the class area while the timeline loads and say so on error -- src/modules/person-page/template/TeacherCard.tsx
- a classes-error line on the teacher card when the timeline fails -- grep: Classes could not load

## Files
- src/modules/person-page/template/PersonTemplate.tsx
- src/modules/person-page/template/TeacherCard.tsx
- src/pages/TeacherProfile.tsx
- src/modules/person-page/template/__tests__/views.test.tsx


## Context

INVENTORY.md not needed: fixes on screens already in the owner-approved canvas.

Repo 123constante/bachata-website. Branch `feat/person-template-s2b` from origin/main. One PR.
Never run `gh api` (it hangs on a permission prompt). Read files on other branches with
`git fetch origin <branch> && git show FETCH_HEAD:<path>`.

READ FIRST, it is the spec and wins over everything else: `docs/person-page/ARC.md` on main.
Also the S1b review whose nits this slice closes:
`git fetch origin claude/review-2656-r1 && git show FETCH_HEAD:docs/review/2656-r1.md` (N2, N3, N4).

A sibling slice S2a (model) runs at the same time on `feat/person-template-s2a` and owns `model.ts`,
`__tests__/model.test.ts` and `ARC.md`. Do NOT touch those three files; use the model as it is on main.

Design: owner-approved canvas https://claude.ai/artifact/KjwRuYpoby1CdCnhbkdLPN ("Person page template").
Look = board M1-list on https://claude.ai/artifact/HuZq8dc1RKUwbstWvj42wd.

Size: max 4 files, 400 lines. Files: `src/modules/person-page/template/PersonTemplate.tsx`,
`src/modules/person-page/template/TeacherCard.tsx`, `src/pages/TeacherProfile.tsx`,
`src/modules/person-page/template/__tests__/views.test.tsx`.

## Build

1. **W2 link-row gap (walk finding, all 3 people):** in About, the Instagram and Website rows show a
   visible gap between the label and the handle, because the link is a 44 px `inline-flex` box with its
   text centred under the label. Make link rows look like the plain rows (From, Languages): the value
   sits right under the label with the same spacing, and the tap area stays at least 44 px high
   (e.g. make the whole row the link, or pull the box up with negative margin). Explicit px, no rem.
2. **N3 More/Less tap width:** add `minWidth: t.tap` to the More/Less button.
3. **N2 More button test:** in `views.test.tsx`, stub `scrollHeight` / `clientHeight` on the bio element
   so it overflows; assert the More button renders, is 44 px high and wide, and toggles More -> Less with
   `aria-expanded`.
4. **N4 classes while loading:** today `classes: timeline.data ?? []` shows "No classes coming up" (or
   Julian's "No teaching details or classes added yet.") before the timeline answers, then the card grows.
   Pass the timeline's loading and error state from `TeacherProfile.tsx` to `TeacherCard` as props (no
   model change). While loading: hold the "Next classes" area at one class-row height with a skeleton and
   show neither empty note. On error: show "Classes could not load." (muted) instead of "No classes coming
   up", and no empty note. Test all three states (loading, error, loaded empty) in `views.test.tsx`.

Flag OFF must leave the page exactly as today (existing test or a diff proving the OFF branch is untouched).
HTML entities in JSX, never raw Unicode punctuation. Colours only from `tokens.ts`; list contrast pairs used.

No migration, no RPC change, no save path, no admin screen. Switch OFF; prod unchanged.

## Done when

- `npm run test:unit -- template` green; `npx tsc --noEmit -p tsconfig.app.json` 0 errors;
  `npm run lint` links green (say which links are red on main too and not yours); `npm run pre-ship` green.
- One EARLY checkpoint push (`[skip preview]`) once tests pass, then the final push. Never end a turn
  with work unpushed or a background task running.
- PR from `~/.claude/docs/pr-body-template.md` shape with "Verified on real data" block and honest
  "Not verified" (390x844 walk of Julian Mr M, Anna Galenda, Kike & Nahir with both flags ON is done by the
  orchestrator after S2a + S2b merge).
