# WEBSITE: Person page template S2a -- model fixes (switch OFF)

Brief-version: 2
Branch: feat/person-template-s2a

## What main lacks
- extends: the About Instagram row must take an instagram.com website link and drop a same-handle website -- src/modules/person-page/template/model.ts
- a written S2 decisions section (profile views on tab taps, bot body, website rule) -- grep: S2 decisions

## Files
- src/modules/person-page/template/model.ts
- src/modules/person-page/template/__tests__/model.test.ts
- docs/person-page/ARC.md


## Context

INVENTORY.md not needed: fixes on screens already in the owner-approved canvas.

Repo 123constante/bachata-website. Branch `feat/person-template-s2a` from origin/main. One PR.
Never run `gh api` (it hangs on a permission prompt). Read files on other branches with
`git fetch origin <branch> && git show FETCH_HEAD:<path>`.

Design: owner-approved canvas https://claude.ai/artifact/KjwRuYpoby1CdCnhbkdLPN ("Person page template").

READ FIRST, it is the spec and wins over everything else: `docs/person-page/ARC.md` on main.
Also the two reviews whose nits this slice closes:
`git fetch origin claude/review-2655-r1 && git show FETCH_HEAD:docs/review/2655-r1.md` (S1a nits N1-N5) and
`git fetch origin claude/review-2656-r1 && git show FETCH_HEAD:docs/review/2656-r1.md` (S1b nits; this slice takes N8 as a decision only).

A sibling slice S2b (views) runs at the same time on `feat/person-template-s2b` and owns
`PersonTemplate.tsx`, `TeacherCard.tsx`, `src/pages/TeacherProfile.tsx` and `__tests__/views.test.tsx`.
Do NOT touch those four files.

Size: 3 files, 400 lines. Files: `src/modules/person-page/template/model.ts`,
`src/modules/person-page/template/__tests__/model.test.ts`, `docs/person-page/ARC.md`.

## Build (model.ts)

1. **N1 levels:** the teacher RPC has no levels field. Remove `levels` from the input type, the
   teacher role card and the `empty` rule. (TeacherCard.tsx does not read it; check with grep.)
2. **N2 languages:** `about.languages` = `languageLine(p.row.languages)` (the shared helper; find it with
   grep), not a second copy of the join.
3. **N3 + W1 Instagram and website (one rule, real prod shapes below):** delete `handleOf`. Get the
   handle with `stripInstagram` from `src/lib/instagramHandle.ts` (prefix `@`); a post or reel URL must
   never become a handle. Then, for the website value:
   - website is NOT an instagram.com link: Website row as today.
   - website IS an instagram.com profile link and `instagram` is empty: it becomes the Instagram row
     (handle label, profile href); no Website row.
   - website IS an instagram.com link with the SAME handle as `instagram` (compare handles, case-blind,
     not URLs): no Website row.
   - website IS an instagram.com link with a DIFFERENT handle: keep a second link, label `@<handle>`,
     row label stays "Website" (S2b may restyle).
   - website is an instagram.com post/reel link (`/p/`, `/reel/`): no Website row, never a handle.
   Prod `dancer_profiles` (archived_at null), counted 2026-12-01: 60 have `website_url`; 47 are
   instagram.com links; 40 of those have `instagram` empty; 7 have both, 6 same handle, 1 different;
   0 post/reel links. Julian Mr M (website `instagram.com/julianmrm`) must show ONE Instagram row
   `@julianmrm` and no Website row.
4. **N5 sort:** sort next classes by `wallDayOf` + time (or the `londonDate` key), not the raw string,
   so a `T` / space mix sorts right.
5. **N4 test fixture:** the "past" cancelled-test fixture uses a real past date (`2026-11-20`).

Table tests in `model.test.ts` for every row of rule 3 plus Julian, Anna Galenda (IG `galendaanna`)
and Kike & Nahir (IG + `kikeynahironline.com` both shown). Run the new rule-3 tests against the
unfixed code first and say in the PR which failed.

## Decisions to write into ARC.md (short "S2 decisions" section)

- **N8 profile views:** no `emitProfileView` on role-tab or Team-tab taps. Each tab is a link to a
  page that already emits its own view on load; emitting on the tap would double count.
- **S1b N1 bot body:** bots get full og/title/description on `/teachers/*` (checked on the owner-day
  preview 2026-12-01); the SSR body is the loading skeleton. Accepted: share cards read meta only.
- **W1 rule:** the rule-3 table above.

No migration, no RPC change, no save path, no admin screen. Switch OFF; prod unchanged.

## Done when

- `npm run test:unit -- template` green; `npx tsc --noEmit -p tsconfig.app.json` 0 errors;
  `npm run lint` links green (say which links are red on main too and not yours); `npm run pre-ship` green.
- One EARLY checkpoint push (`[skip preview]`) once tests pass, then the final push. Never end a turn
  with work unpushed or a background task running.
- PR from `~/.claude/docs/pr-body-template.md` shape with "Verified on real data" block (the prod counts
  above) and honest "Not verified" (browser walk is done by the orchestrator after S2a + S2b merge).
