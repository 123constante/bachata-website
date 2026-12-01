# REVIEW: website PR #2667 r1 (person template colours to Midnight, Sonnet build)

Repo 123constante/bachata-website. Review branch `claude/review-2667-r1` from origin/main. Docs only: write `docs/review/2667-r1.md` there. Never edit the PR branch, never merge or approve. Never run `gh api`.

Size: 1 file, under 100 lines (the review doc).
Design: owner picked colour set "4 Midnight" (navy ground #0B1426, amber accent #FFA600) for ALL person profiles. Spec = `docs/person-page/ARC.md` "Tokens" section on the PR branch. Flag VITE_ENABLE_PERSON_TEMPLATE stays OFF; look-only change.

## What to review
`git fetch origin feat/person-template-midnight && git diff origin/main...FETCH_HEAD` (5 files: template/tokens.ts, PersonTemplate.tsx, TeacherCard.tsx, __tests__/model.test.ts, docs/person-page/ARC.md). Put the PR head sha in the doc as `head <sha>`.

Depth: QUICK (view only, flag OFF). Check:
1. Contrast (WCAG AA, compute ratios): ink/muted/sub on ground and card.bg; accentText on card.bg and ground; onAccent on accent (current tab); cardHead.ink and cardHead.small on cardHead.bg; chip.ink on chip.bg; flagChip border. List each ratio; any under 4.5 for text under 18px is a finding.
2. No leftover reference to removed tokens (accentHover, onAccentSmall) anywhere in src; no hex outside tokens.ts in the template folder (`git grep -n '#[0-9A-Fa-f]\{6\}' -- src/modules/person-page/template`).
3. Root `minHeight: '100vh'` in PersonTemplateShell sits under the site header inside GlobalLayout: does it add a header-height scroll on short pages at 390x844, or leave a light band below on tall ones? Recommend keep / `calc(100dvh - header)` / drop, with reason (read GlobalLayout `fitContent`).
4. Any component in the template folder (or shared one it renders, e.g. GlobalLayout background, focus ring PT_FOCUS, skeleton bg rowLine) still assuming a light ground, so text or skeleton becomes invisible on navy.
5. Tests: `npx vitest run src/modules/person-page/template` green; the "no old values" test bites (put one old hex back, run, revert).
6. No raw non-ASCII punctuation in JSX.

Verdict line at top: `## Verdict: PASS` / `## Verdict: PASS WITH NITS` / `## Verdict: BLOCK`.
