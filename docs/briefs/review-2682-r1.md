# REVIEW: website PR #2682 r1 (person template S3-3a: dancer card view, flag off, Sonnet build)

Repo 123constante/bachata-website. Review branch `claude/review-2682-r1` from origin/main. Docs only: write `docs/review/2682-r1.md` there. Never edit the PR branch, never merge or approve. Never run `gh api`.

Size: 1 files, 120 lines (the review doc).
Design: S3-3a of the person page template (spec `docs/person-page/ARC.md`; approved canvas https://claude.ai/artifact/KjwRuYpoby1CdCnhbkdLPN boards J-dancer / K-dancer; look source https://claude.ai/artifact/HuZq8dc1RKUwbstWvj42wd board M1-list). The builder's brief: `git fetch origin brief/person-template-s3-3a-dancer-view && git show FETCH_HEAD:docs/briefs/person-template-s3-3a-dancer-view.md` -- review against it. View only, not wired to any page; flag VITE_ENABLE_PERSON_TEMPLATE stays OFF.

## What to review
`git fetch origin claude/person-template-s3-3a-dancer-view && git diff origin/main...FETCH_HEAD` (2 new files: template/DancerRoleCard.tsx, template/__tests__/dancerRoleCard.test.tsx). Put the PR head sha in the doc as `head <sha>`.

Depth: QUICK (view only, flag OFF, no I/O, no saves). Check:
1. Inventory: every field of the `dancer` RoleCard in `template/model.ts` (headline, rows, styles, songs, achievements, partner { title, lines, note }, emptyNote) is drawn exactly once; ARC Sources row "Dancer card" covered.
2. Order and frame per brief: CardHead ('Dancer' + headline) then rows, styles, songs, achievements, partner; same `cardStyle`/`labelStyle`/tokens as TeacherCard; imports `CardHead`, does not edit TeacherCard.tsx, views.test.tsx or model.ts.
3. emptyNote set = one muted `pt-empty-note` line and nothing else.
4. Dividers only between two shown sections, never above the first; N3: partner block with no lines and no note = title only, no empty box, divider or padding.
5. Songs and achievements full text, wrapping, never truncated (no `truncate`, no ellipsis); styles chips wrap, no "+N".
6. Tests built from `personTemplateModel({ role: 'dancer' })`, never hand-made cards; cover every case in the brief (full, Kike & Nahir, looking-only, not-looking-with-fields, dancer null, 200-char text, no hex / no non-ASCII file read). One test bites: break something, run, see fail, revert.
7. Real prod shapes (196 dancers; songs 4, looking 4 with 2 lacking years, achievements 6): every combination gives a non-blank card, no field twice, no stray dividers.
8. `npx vitest run src/modules/person-page` green; `npx tsc -p tsconfig.app.json --noEmit` 0 errors in branch files.
9. Rules: no hex outside tokens.ts; HTML entities in JSX, no raw non-ASCII punctuation; text sizes px; section labels sentence case.

Verdict line at top: `## Verdict: PASS` / `## Verdict: PASS WITH NITS` / `## Verdict: BLOCK`.
