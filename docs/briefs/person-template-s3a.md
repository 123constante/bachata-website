# WEBSITE: Person page template S3a -- model nits (switch OFF)

Brief-version: 2
Branch: feat/person-template-s3a

## What main lacks
- extends: the About Instagram row must accept an m.instagram.com link in the Instagram box and give a clean profile href for a different-handle website -- src/modules/person-page/template/model.ts
- a deterministic class order on equal start keys -- grep: eventId tie-break

## Files
- src/modules/person-page/template/model.ts
- src/modules/person-page/template/__tests__/model.test.ts


## Context

INVENTORY.md not needed: nits on screens already in the owner-approved canvas; no visible change for real data.

Repo 123constante/bachata-website. Branch `feat/person-template-s3a` from origin/main. One PR.
Never run `gh api` (it hangs on a permission prompt). Read files on other branches with
`git fetch origin <branch> && git show FETCH_HEAD:<path>`.

READ FIRST, it is the spec and wins over everything else: `docs/person-page/ARC.md` on main ("S2 decisions", W1 table).
The review whose nits this slice closes:
`git fetch origin claude/review-2658-r1 && git show FETCH_HEAD:docs/review/2658-r1.md` (N1-N5).

A sibling slice S3b (views) runs at the same time on `feat/person-template-s3b` and owns
`PersonTemplate.tsx`, `TeacherCard.tsx`, `pages/TeacherProfile.tsx`, `__tests__/views.test.tsx`.
Do NOT touch those; do not change the model's exported types or field names (S3b reads them as on main).

Size: 2 files, 400 lines max.

## Build

1. **N1 sort test that can go red:** swap the "T / space mix" fixtures so a raw-string sort is WRONG, e.g.
   `'2026-12-05T18:00:00+00:00'` and `'2026-12-05 20:00:00+00'` must come out T-row first. Prove it: with
   `classKey` replaced by the raw value the test fails (say so in the PR; then restore).
2. **N2 m. link in the Instagram box:** `linkRows` reads the Instagram box with `normalizeInstagramHandle`,
   which knows only `www.`; an `m.instagram.com/<name>` value gives no row. Read the box through
   `checkInstagramField` (src/lib/instagramHandle.ts) first, so both boxes take the same links; a value
   it refuses gives no Instagram row (same as today). A post/reel link is never a handle.
3. **N3 table rows:** add model tests for: Instagram box `m.instagram.com/name`; website with upper-case
   host `HTTPS://WWW.INSTAGRAM.COM/name`; website of bare `instagram.com` / `https://instagram.com/` (no
   name: no Instagram row from it and no Website row; state that in the test name). Do not edit ARC.md.
4. **N4 clean href:** for a website that is an Instagram link with a DIFFERENT handle, the Website row's
   href becomes `instagramProfileUrl(wh)` (src/lib/instagramHandle.ts), so `?igsh=` and other queries drop.
   Label stays `@<handle>`. Test with a `?igsh=abc` link.
5. **N5 tie-break:** equal `classKey` values sort by `eventId` (string compare) so the order never depends
   on RPC order. Test with two classes at the same minute given in reverse id order.

No visible change for prod data (review: prod has 0 of each N2/N3 shape). No JSX in this slice.
No migration, no RPC change, no save path, no admin screen. Switch OFF; prod unchanged.

## Done when

- `npm run test:unit -- template` green; `npx tsc --noEmit -p tsconfig.app.json` 0 errors;
  `npm run lint` links green (say which links are red on main too and not yours); `npm run pre-ship` green.
- One EARLY checkpoint push (`[skip preview]`) once tests pass, then the final push. Never end a turn
  with work unpushed or a background task running.
- PR from `~/.claude/docs/pr-body-template.md` shape with "Verified on real data" block and honest
  "Not verified" (390x844 walk is done by the orchestrator after S3a + S3b merge).
