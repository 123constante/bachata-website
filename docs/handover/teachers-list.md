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

## CI steps run locally
| Step | Result |
|---|---|
| tsc | 0 errors on 32bfeac |
| unit (full, before two small fixes) | 17 fail / 42500 pass: contract tests with no Supabase key, and network-dependent integrity tests |
| teachers + flag tests after merging main | 346 pass |
| phone walk, teachers spec (390x844 and 360x640) | 16 pass |
| knip, dancer-area isolation, mojibake, legacy tables/RPCs, integrity, plan hygiene | pass |
| lint chain | 7 links red, all 7 red on main |
| build | pass |
| check:images, wallclock-brand, rpc-typing | red; no teachers file named |
| bundle budget, first-load requests, chunk cycles, lazy-route CSS, doc weight | do not pass locally (see Not verified) |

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
