# REVIEW: website PR #2655 r1 (person template S1a, Sonnet build)

Repo 123constante/bachata-website. Review branch `claude/review-2655-r1` from origin/main. Docs only: write `docs/review/2655-r1.md` there. Never edit the PR branch, never merge or approve. Never run `gh api`.

Size: 1 file, under 200 lines (the review doc).
Design: no design work; S1a has no view. Spec = `docs/person-page/ARC.md` on the PR branch (approved canvas https://claude.ai/artifact/KjwRuYpoby1CdCnhbkdLPN).

## What to review
`git fetch origin feat/person-template-s1a && git diff origin/main...FETCH_HEAD`. Spec: `docs/person-page/ARC.md` on that branch (binding). Brief: `git fetch origin brief/feat/person-template-s1a && git show FETCH_HEAD:docs/briefs/person-template-s1a.md`.

Depth: QUICK (pure model + tests, flag OFF, no saves). Check:
1. `model.ts` matches the ARC DATA CONTRACT and every Situations row has a test that would fail if the rule broke (e.g. max 3 classes, past/cancelled excluded, no tab row for one role, Team tab only with a team, Website hidden when same as Instagram, language order kept + codes to English names, About me row hidden when bio empty).
2. Reuses existing helpers (`roleTagsFor`, `normaliseNationalityCode`, `resolvePublicName`, `londonDate.ts`, `languageLine`) instead of copies.
3. Day boundaries use London date (`londonDate.ts`), not UTC/local `new Date()` compares.
4. The worker flagged: teacher `levels` field name is a guess, and class `cancelled` is optional. Check the real teacher read (grep the RPC used by `TeacherProfile.tsx` / `useProfileProgramAppearances` and its types in `src/integrations/supabase/types.ts`) and say whether the model's input names match; mismatch = BLOCK only if it would ship wrong data once wired, else a nit for S1b.
5. `tokens.ts` holds every hex; no hex in `model.ts`. `featureFlags.ts` addition matches file style; flag defaults OFF.
6. HTML-entity / mojibake rule: no raw Unicode punctuation in `.ts` strings that render.
No tests run locally needed beyond reading; CI runs them.
