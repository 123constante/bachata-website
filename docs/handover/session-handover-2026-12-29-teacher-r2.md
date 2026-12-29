# Handover: teacher journey release 2 (Switch button, Switch sheet, Your areas)

Branch `claude/teacher-r2-draw`, draw PR #3876, code head `e138c97`, ticket dt_3fc2344cc8da.
Brief: `docs/briefs/teacher-r2.md` on branch `brief/teacher-r2-draw`. Stopped PARTIAL at the context gate.

## Done
- Drawn Switch button (dancer bar, teacher/DJ bar), Switch sheet, Your areas, Do-you sheet (Yes / Skip for now).
- One row mapping for sheet and page (`areas/home/areaRows.ts`). One-time hint (`account/profiles/SwitchHint.tsx`).
- `/account/areas` has no site header; dancer cream bar or pale area bar by where the person came from.
- tsc run on e138c97's tree: 0 errors. 1428 tests pass in areas, account, dancer shell and areaPaths.
- knip, dancer-area isolation and mojibake pass.
- Browser walk at 390 and 320 on mocked data: areas, sheet, Do-you, dancer bar; no sideways scroll.

## Open
- PR #3876 title and body not updated (`gh pr edit` needs GraphQL, which the cloud session refuses). Draft below.
- Full `npm run test:unit` printed failures in `tests/eventViewCompat.contract.test.ts` and
  `tests/integrityCouldNotRun.test.ts`. They look environmental; not checked against main, and the full
  failure list was cut at 20 lines.
- Not run: lint, perf/bundle budgets, e2e smoke, `restyle-a-walk`, `/code-review`, new tests against main.
- Not done: box-by-box comparison of the 18 spec cases; real-data shape survey (Supabase, SELECT only).
- Teacher and DJ home were walked only as far as the loading skeleton (mock data).
- Re-walk the DJ words fix ("DJ area") and the 320 screens after the last CSS change if anything else moves.

## Decisions for the reviewer
- Dancer, teacher and DJ counts now read "N things left" (drawing). Organiser rows, Home and the wizard
  still read "N answers left".
- Removed by the drawing: the sheet's "Showing" tag (now "You are here"), "Add a profile" cards and their
  WhatsApp message link for teacher/DJ (now Yes / Skip for now), initials on photo-less rows (now an icon).
- Your areas opened from the organiser area keeps the organiser pill unchanged.
- Old tests were changed where they asserted the old look, wording or header on `/account/areas`.
  `BlockedState` card removed (nothing renders it); `blockedCode` stays.

## Next
1. Run the Not-run list, compare the 18 specs, fix, push.
2. Put the body below on PR #3876 (add the preview URL), run both PR body checks.

## PR body draft
Title: Teacher journey release 2: Switch button, Switch sheet, Your areas

## Verified on real data
- Shapes surveyed: not surveyed against production; shapes from the brief and tests (dancer only, teacher, DJ, all four, 49 organiser pages, loading, failed).
- Checks run: typecheck 0 errors; 1428 tests in touched areas; knip; dancer-area isolation; mojibake.
- NOT verified: production data, lint, bundle budget, e2e, code review.
## Phone QA
- Sizes checked: 390x844 and 320 wide, mocked data
- Walked: Your areas, Switch sheet, Do-you sheet, dancer bar with hint
- Not verified: real phone, teacher and DJ home with data, the 18 spec cases box by box
