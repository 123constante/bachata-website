# BRIEF: fix review items on Other cities (S1b fix1, Website repo)

Branch: claude/teacher-other-cities-web (same branch, same PR #3260). Switch stays OFF. Model: Opus.
Size: 6 files, 120 lines

## Why
Independent review of PR #3260 at head 55790d563909 was PASS WITH NITS. Items 1 and 2 are visible differences from the FROZEN mockup https://claude.ai/artifact/JirGu1s1YNv7GGZivuNEed (read it with the Artifact tool, action read; sections A-D). They must match before the switch goes on. The mockup wins over this brief.

## First: INVENTORY
BEFORE building, write `docs/handover/teacher-other-cities-fix1-INVENTORY.md`: every field, state and option of the Other cities block (list, error, pending, London-no-match, unknown slug, empty) from the frozen mockup, the current Website code and the public page, file:line cited, GAPs listed. End it with a coverage count (states in mockup / states matched).

## Fix (all behind the existing switch VITE_ENABLE_TEACHER_OTHER_CITIES; switch OFF must stay byte-for-byte as today)
1. `src/pages/Teachers.tsx` ~345 error state: use the red note box (reuse the existing teachers-load-error style) with the text `Could not load teachers in other cities.` and `Try again` on its own underlined line. Not grey inline text.
2. `src/pages/Teachers.tsx` ~683 London-no-match: show a LONDON heading, then a soft tinted note box, then the OTHER CITIES heading. Not a plain grey centred paragraph. Copy exactly as in the mockup.
3. `src/pages/Teachers.tsx` ~696: the London heading must not pop in after load. Show it whenever the switch is on and the read is pending or has rows (no layout shift).
4. `app/routes/list.teachers.tsx` ~22: run the two SSR reads with `Promise.all`.
6. `src/modules/teachers/otherCities.ts` ~62: for mode `unknown` keep the old note (it must not say "listed below" when nothing is listed).
8. Register the switch in `src/lib/featureFlags.ts` flags (read at call time) instead of reading `import.meta.env` directly.
9. `src/integrations/supabase/types.ts` ~16194: move the new function into alphabetical order.
Also: item 7 in the review (`TeachersOtherCities.test.tsx:172` proves nothing, fake has only london active): make that test use a fake with a non-London active city so it proves the case. Item 5 (city.teachers.tsx shows Other cities on an active non-London city): note it in the handover only, do not change.

## Failure list (each keeps or gets a test)
Read error (red box + Try again works, retry refetches); London no match; unknown slug; read pending (heading present, no shift); switch OFF identical render. Typed input is never lost: no typed input on this page.

## Files
Only the files named above plus the test file and `docs/handover/teacher-other-cities-fix1.md`. Touch nothing else.

## Proof in the PR
`npx vitest run` on the touched tests passes, `npx tsc --noEmit -p .` 0 errors. 390x844 screenshots with the switch on: error state, London-no-match, normal list. Compare each to the mockup and say any difference.

## Done when
Push once to claude/teacher-other-cities-web. Never merge or approve. Stop after the push and report. Final commit subject ends with [worker-done <ticket>].
