# Brief: Person template S3-2a: DJ card view + model nits N1/N2 (flag off)
Brief-version: 2
Branch: claude/person-template-s3-2a-dj-view
Size: 5 files, ~280 lines
Model: sonnet (view + pure model fixes behind a flag that is OFF; no I/O, no saves)
Design: owner-approved mockup canvas https://claude.ai/artifact/KjwRuYpoby1CdCnhbkdLPN ("Person page template", boards J-dj / J-dancer, K-dancer, Main); look source https://claude.ai/artifact/HuZq8dc1RKUwbstWvj42wd board M1-list; spec docs/person-page/ARC.md.

## Goal
Person page template (spec: `docs/person-page/ARC.md`, switch `VITE_ENABLE_PERSON_TEMPLATE`, OFF in prod). S3-1 (#2674) made the DJ and dancer cards real in the MODEL. This slice draws the DJ card (a view only; the page wiring is S3-2b), and fixes two model nits from review 2674-r1 so the view never shows a wrong count or "0 to 0 years". No page file, no RPC, no Supabase read in this slice.

## What main lacks
- No DJ card view: `RoleCard` kind `dj` has no component -- grep: DjCard
- extends: the DJ headline builds its own words with `plural`, so 1 gig shows "1 gig coming up"; the owner rule (shared `countLabel`, shown only from 2) must be the one mapping -- src/modules/person-page/template/model.ts
- extends: `partnerYears(0, 0)` returns "0 to 0 years" -- src/modules/person-page/template/model.ts

## Files
Only these 5:
1. `src/modules/person-page/template/model.ts`
2. `src/modules/person-page/template/__tests__/model.test.ts`
3. `src/modules/person-page/template/TeacherCard.tsx`
4. `src/modules/person-page/template/DjCard.tsx` (new)
5. `src/modules/person-page/template/__tests__/views.test.tsx`

## What to build
0. Inventory first: the DJ card's field list is the ARC Sources row "DJ card" (`docs/person-page/ARC.md:92`) plus the `dj` RoleCard type in model.ts (headline, djName, genres, next, noEventsNote, emptyNote) and the states loading / error / loaded. That list is the INVENTORY.md for this slice (no new file); report coverage (covered / total) in the PR body.
1. Model nits. N1: `djCard` headline = `countLabel(count, 'gigs coming up')` from `../facts` (`facts/index.ts:81`); delete the own `plural` wording. Test: replace `DJ headline: one gig is "1 gig coming up"` with a table: 0 -> null, 1 -> null, 2 -> '2 gigs coming up', 20 -> '20 gigs coming up' (headline counts every upcoming gig, not just the 3 shown). N2: `partnerYears`: both 0 -> null (hidden), same as min-only 0; add the row to the existing years table (prod has no 0/0 row today).
2. Shared pieces (TeacherCard.tsx): move the card head (title + optional headline, `pt-headline`) and the "next events" block (loading skeleton row, error line, list of up to 3 event links, empty line) into two exported components in the same file, `CardHead` and `NextEvents`, with props for the label ("Next classes" / "Next gigs"), the error words ("Classes could not load." / "Gigs could not load."), the empty words (card's `noClassesNote` / `noEventsNote`) and the test ids. `TeacherCard` uses them. Teacher DOM, text and test ids must not change: every existing teacher test in `views.test.tsx` stays green unchanged.
3. `DjCard.tsx`: `DjCard({ card, eventsState = 'loaded' }: { card: Extract<RoleCard, { kind: 'dj' }>; eventsState?: ClassesState })`, same layout as TeacherCard:
   - head: `CardHead` with 'DJ' + headline.
   - empty note: same rule as the teacher (`emptyNote` + loading = one-line skeleton; `emptyNote` + loaded = muted line).
   - "DJ name" row (label then value) only when `djName`.
   - "Genres" chips (wrap, no "+N") only when `genres.length`; divider rules as the teacher's styles.
   - `NextEvents` with 'Next gigs', 'Gigs could not load.', `card.noEventsNote`; row links go to `/event/:id` like the teacher's.
   - test ids `pt-dj-card`, `pt-dj-name`, `pt-genres`; the shared ones (`pt-headline`, `pt-classes`, `pt-classes-loading`, `pt-classes-error`, `pt-empty-note`) stay as the teacher's so one test helper reads both.
4. Tests (`views.test.tsx`, new `describe('DjCard on real shapes')`, built from `personTemplateModel` with `role: 'dj'`, never hand-made cards):
   - Julian (Mr M): dj_name 'Mr M', 1 genre, 2 upcoming + 1 past + 1 cancelled gig -> headline '2 gigs coming up', DJ name row, 1 chip, 2 gig rows.
   - 1 upcoming gig -> no headline, 1 row.
   - no name, no genres, no gigs, loaded -> empty note only; loading -> one-line skeleton, no "Next gigs".
   - name only, gigs loaded empty -> 'No gigs coming up'.
   - 20 gigs -> 3 rows, soonest first.
   - error state -> 'Gigs could not load.', no empty note.
   - add 'DjCard.tsx' to the "no hex colour and no raw non-ASCII" file list.

Prod facts (2026-12-01, counts only): 27 DJs, 6 with genres (max 1 each), 12 with no DJ name.

## Rules
- tokens.ts stays the only file with a hex. HTML entities in JSX, never raw Unicode punctuation.
- Tap targets: explicit px (`t.tap`), never rem sizes.
- Files over 2 KB go through `scripts/safe-edit.py` (the pre-write hook prints the call). Read this brief with git, never `gh api`.
- No other file. If a 6th file is needed, stop and explain in the PR.

## Checklist
- [ ] `npx vitest run src/modules/person-page` green; every pre-existing teacher test unchanged
- [ ] `npx tsc -p tsconfig.app.json --noEmit` 0 errors in branch files
- [ ] `grep -n "plural(count, 'gig')" src/modules/person-page/template/model.ts` empty
- [ ] PR body from the template; Risk line: `look-only, flag off (view, not wired)`; Verified block lists the prod counts above; "Not verified: page wiring (S3-2b), 390x844 walk".
- [ ] Open ONE PR, do not merge.
