# Handover: door scanner new look

Done: inventory, matrix test (red then green), DoorLookV2.tsx (279 lines, a bit over the ~250 target), DoorScreen flag branches. Flag OFF paths untouched.
Left: no PR opened (gh pr is refused here; open it from branch claude/organiser-look-scanner, title: feat(organiser): Door scanner new look (flag VITE_ENABLE_ORGANISER_LOOK_NIGHT off)). Browser walk at 390x844. Vercel preview URL.
tsc run on HEAD: 0 errors in branch files.

## PR body

## Verified on real data
- Shapes surveyed: door list shapes from the prod survey of 2026-11-18 as recorded in door.r4.matrix.test.tsx (1 series with 4 tickets, 2 with types and none sold, 107 with no ticket types), plus every result kind in RESULT_TABLE. No new prod query this run.
- Checks run: npx vitest run src/modules/organiser/p3/door src/modules/organiser/p3/r4 (42 files, 1020 tests; new matrix red 6 failed before the build, green after); npx tsc --noEmit (0 errors in door files); npm run check:mojibake.
- NOT verified: browser walk at 390x844 (no deploy login here); real camera scan on a phone; Vercel preview URL; full CI jobs not run locally.
## Phone QA
- Sizes checked: none yet.
- Walked: nothing in a browser.
- Not verified: 390x844 walk of Scan, result card, Search tab and Undo bar with the flag on.
