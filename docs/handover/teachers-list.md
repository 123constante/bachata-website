# Teachers list: handover (PR #3599)

tsc run on 32bfeac: 0 errors in branch files.

The PR body still holds the bot's TO FILL stub: the worker could not edit it (gh pr edit is refused here; gh api was ruled out by the task). Paste everything below the line into PR #3599.

---

The live /teachers page is now the drawn screen (draw/teachers-list), fed with real data. Brief: brief/teachers-list, docs/briefs/teachers-list.md.

- Gone on purpose: flags, city on each card, years, Group/Private, Instagram/website marks, the two big buttons, the people chips row.
- One loader reads the list and teaching styles together (2 s wait), orders once, never reorders on screen.
- Faces are real links; Back restores style, search and place; reload starts fresh.
- Screen additions: style list on ui/sheet, Back restore, "city not on" note, ItemList, accent-blind search.
- The bottom bar and city sheet render on `document.body`. Shared cause: `PageTransition` leaves `filter: blur(0px)` on its box, so any `position: fixed` inside a page is pinned to the page, not the screen. Not fixed here (every page).
- Fixed in the drawn screen: the turning city word could stay invisible when the city name arrived mid-turn.
- `/city/:slug/teachers` server meta (city.teachers.tsx) keeps the old description; that file belongs to the city-SEO PR.

Tests changed on purpose: the two page test files and the phone spec asserted the old screen; the teachers entry left the nationality-flag surface matrix (no flags now); "cities read fails" now keeps the London list (brief).

## Review fixes (round 1)
- A failed refetch of an already loaded city name no longer drops the "Tell us" form and its text.
- Clear-search x is 44px wide again and the magnifier keeps its 17px left padding.
- A teacher save invalidates the list; a list whose styles read failed or timed out is read again on the next visit (`loadTeachers` now returns `{ teachers, stylesMissing }`, so the slow-read test reads `.teachers`).
- A failed cities read still offers London in the city sheet.

## CI steps run locally
Run on the review-fix code (4c75188, main merged in).

| Step | Result |
|---|---|
| typecheck (`npm run typecheck`; bare `tsc -p .` compiles nothing and is blocked here) | 0 errors |
| unit (full) | 17 fail / 42527 pass: the same 5 contract and network test files as before |
| new review-fix tests on the unfixed code | 7 fail (6 new, 1 changed), all pass with the fix |
| phone walk, teachers spec (390x844 and 360x640) | 16 pass |
| knip, dancer-area isolation, mojibake, legacy tables/RPCs, integrity, plan hygiene, eslint on touched files | pass |
| lint chain | 7 of 40 links red, as many as before; no teachers file named |
| build | pass |
| after merging main again | typecheck 0; teachers + areas 572 pass, 1 flaky (areas.teacherStyles wizard step, then 39/39 three times alone) |
| real browser, typed-search pill (both phone sizes) | clear button 44x56, magnifier padding 17px |
| check:images (strict), rpc-typing, wallclock-brand, lint:architecture | red; no teachers file named |
| bundle budget, first-load requests, chunk cycles, lazy-route CSS, doc weight | not re-run (see Not verified) |

## Verified on real data
- Shapes surveyed: London 51 (9 with styles, 43 with links or languages, 0 without photo, 0 surname-hidden), Other cities 33, active cities 2, 34 style rows with 15 spellings including "Cha cha cha"; public read on teacher_role_details confirmed.
- Checks run: read-only SELECTs on prod; table tests for city, styles, search and Back shapes; browser walk on a fake with the same shapes.
- NOT verified: the page against the live database in a browser; size and CSS-timing guards (bundle budget cannot read vite.config, first-load finds no index.html, chunk cycle lib-account/lib-event-rules not compared with main); e2e smoke; preview URL.

## Phone QA
- Sizes checked: 390x844, 360x640, and 320 wide for sideways spill.
- Walked: London, Manchester, empty Leeds, switched-off Madrid, unknown city; style sheet; search and no match; open a teacher and Back; Tell us; city sheet.
- Not verified: a real phone, the on-screen keyboard over the search box, reduced motion in a browser.

Preview URL: not available from this session (Vercel API blocked); see the Vercel check on the PR.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiAJuJVAuCxXeAWjYFB
