# WEBSITE: Person page template S3b -- link underlines + view nits (switch OFF)

Brief-version: 2
Branch: feat/person-template-s3b

## What main lacks
- extends: the About Instagram and Website values and each Next classes name must carry an always-on underline -- src/modules/person-page/template/PersonTemplate.tsx
- an always-on underline offset on link text in the template views -- grep: textUnderlineOffset

## Files
- src/modules/person-page/template/PersonTemplate.tsx
- src/modules/person-page/template/TeacherCard.tsx
- src/pages/TeacherProfile.tsx
- src/modules/person-page/template/__tests__/views.test.tsx


## Context

INVENTORY.md not needed: owner click on screens already in the owner-approved canvas.

Repo 123constante/bachata-website. Branch `feat/person-template-s3b` from origin/main. One PR.
Never run `gh api` (it hangs on a permission prompt). Read files on other branches with
`git fetch origin <branch> && git show FETCH_HEAD:<path>`.

READ FIRST, it is the spec and wins over everything else: `docs/person-page/ARC.md` on main.
The review whose nits this slice closes:
`git fetch origin claude/review-2657-r1 && git show FETCH_HEAD:docs/review/2657-r1.md` (N1-N4).

A sibling slice S3a (model) runs at the same time on `feat/person-template-s3a` and owns `model.ts`,
`__tests__/model.test.ts`. Do NOT touch those; use the model as it is on main.

Design: owner-approved canvas https://claude.ai/artifact/KjwRuYpoby1CdCnhbkdLPN ("Person page template").
Look = board M1-list on https://claude.ai/artifact/HuZq8dc1RKUwbstWvj42wd.

Size: 4 files, 400 lines max.

## Build

1. **Underlines (owner click 2026-12-01):** an ALWAYS-ON underline (not hover-only) on:
   the Instagram value and the Website value in About (the `@handle` / site text only, not the label), and
   the class NAME in each Next classes row (not the day chip, not the date/time/venue line).
   NO underline on the Back link or the role tab buttons (assert both). Use `textDecoration: 'underline'`,
   `textUnderlineOffset: 3`, decoration colour from `tokens.ts` (ink or the green accent; list the
   contrast pair). Explicit px, no rem.
2. **N1 (TeacherProfile.tsx):** classesState error only when there is no data:
   `timeline.isError && !timeline.data`; a failed background refetch keeps the shown classes.
3. **N2 link-row test:** assert `target="_blank"`, `rel` contains `noopener`, and the row has no nested
   `a`/`button` (`rows[0].querySelector('a,button')` is null).
4. **N3 zero-classes test:** a teacher with styles and ZERO classes, loaded: `pt-no-classes` reads
   "No classes coming up".
5. **N4 Julian loading->empty height:** for a teacher with no styles/details (Julian shape: the card ends
   as the one-line empty note), the loading state today draws "Next classes" + a skeleton, then shrinks.
   Make the loading state for that shape no taller than the loaded empty note (e.g. skeleton one text line,
   no heading), and test the shape. Teachers WITH details keep the one-row skeleton.
6. **Underline tests** in `views.test.tsx` for item 1 (on IG, Website, class name; off Back + tabs).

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
  orchestrator after S3a + S3b merge).
