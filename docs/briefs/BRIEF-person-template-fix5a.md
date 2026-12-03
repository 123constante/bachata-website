# BRIEF: person template, PR A (fixes 2,3,4) (flag personTemplate stays OFF)

Repo: Website. Branch: claude/person-template-fix5a. One PR. Flag personTemplate stays OFF (no new switch).
Size: 5 files, 400 lines max (TeacherCard.tsx, model.ts, 2 test files).

Design: owner-picked Midnight template (board M1-list, artifact HuZq8dc1RKUwbstWvj42wd; canvas https://claude.ai/artifact/KjwRuYpoby1CdCnhbkdLPN; DESIGN-REGISTRY person template row). Spec: docs/person-page/ARC.md (owner decisions 1-7). Code: src/modules/person-page/template/*.
Max 5 files, 400 lines. One branch, one PR. Flag off: prod pages must not change.
Owner click 2026-12-03: "Fix the 5, then re-walk". Item 1 is data, not code (see bottom).

## Fix 2: date tile shows month over day
TeacherCard.tsx:51 tile renders `{c.day}` only. Render month (short, e.g. "FEB") above the day number.
Model gives `day` and `date` already (model.ts:174); add `month` to TemplateClassRow, derived with the
same London wall-day helper from `../facts` (no formatting in the view). Tile min 40x40.

## Fix 3: date line drops the year
Class row date text must read like "Thursday 11 February 2027" (full weekday, per owner UI-copy rule).
Fix in model.ts (dateLabel call at :174 or a sibling label for this row); do NOT change dateLabel for other pages.

## Fix 4: empty teacher card note
model.ts:255 emptyNote is 'No teaching details or classes added yet.'. Canvas text:
"Styles, levels and years teaching not filled in yet." Use that for the teacher card.
Also P275 (same files): N1 stale 'Julian shape' comment TeacherCard.tsx:21; N2 dead cleanup/show lines
views.test.tsx ~154; N3 emptyNote must not flash a one-line skeleton then jump when the teacher has no
details but upcoming classes.

Also update views.test.tsx loading-height assertions (19px, 44px) in the same PR as the N3 flash fix. Add a test that flag-off render is unchanged.
