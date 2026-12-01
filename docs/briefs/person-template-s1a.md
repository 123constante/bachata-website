# WEBSITE: Person page template S1a -- model + tokens + switch (no view)

Repo 123constante/bachata-website. Branch `feat/person-template-s1a` from origin/main. One PR.
Never run `gh api` (it hangs on a permission prompt). Read files on brief branches with
`git fetch origin <branch> && git show FETCH_HEAD:<path>`.

READ FIRST, it is the spec and wins over everything else:
`git fetch origin brief/feat/person-template-s1a && git show FETCH_HEAD:docs/briefs/person-template-ARC.md`
Commit that file unchanged into your PR as `docs/person-page/ARC.md` (it is file 5 of 5).

Size: 5 files, 400 lines (4 code/test files + the ARC doc unchanged).

Design: owner-approved mockup canvas https://claude.ai/artifact/KjwRuYpoby1CdCnhbkdLPN ("Person page template"; look = board M1-list on https://claude.ai/artifact/HuZq8dc1RKUwbstWvj42wd). S1a has no view; the tokens come from the ARC token table, which was taken from that design.

## Build (max 5 files, 400 lines excl. the ARC)

1. `src/modules/person-page/template/tokens.ts` -- the ARC token table, exactly. Nothing else holds a hex.
2. `src/modules/person-page/template/model.ts` -- pure `personTemplateModel(input) -> { top, tabs, roleCard, about }`
   per the ARC DATA CONTRACT. S1a roleCard covers `teacher` only (styles, levels, years headline,
   next classes max 3, empty note); DJ/dancer return `{ kind: 'pending' }` for now. Reuse, do not copy:
   `roleTagsFor`/`orderedRoles` (tabs), `normaliseNationalityCode`, `resolvePublicName`, `londonDate.ts`,
   `PUBLIC_LINK_REL`. Language normaliser (codes -> English names, dedupe, keep order) lives here;
   if one already exists in `src/` (grep `languageLine`), reuse it.
3. `src/modules/person-page/template/__tests__/model.test.ts` -- table-driven: every row of the ARC
   Situations table, built from the real prod shapes named there (Julian, Anna, Kike & Nahir).
   Inputs are hand-written fixtures of the real field VALUES described in the ARC; no network.
4. `src/lib/featureFlags.ts` -- `personTemplate: import.meta.env.VITE_ENABLE_PERSON_TEMPLATE === 'true'`
   with a comment in the file's existing style; do NOT touch `.env.example` (checked 2026-12-01: it lists no person flags).

No view, no route, no middleware, no migration, no RPC change. Switch OFF; nothing renders differently.

## Done

- `npm run test:unit -- template` green; `npm run lint` links green; `npm run pre-ship` green.
- One EARLY checkpoint push (`[skip preview]`) once tests pass, then the final push. Never end a turn
  with work unpushed or a background task running.
- PR from `~/.claude/docs/pr-body-template.md` shape: "Verified on real data" block (fixtures = prod
  shapes from the ARC; "Not verified": no screen yet).
