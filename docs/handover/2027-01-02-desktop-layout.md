# Handover: desktop layout for home and event page (dt_12458fc48925)

Code head: 3015a113d84b2c8ca51b23fe05fb3104fde1f57f on feat/desktop-layout. tsc run on 3015a113d84b2c8ca51b23fe05fb3104fde1f57f: 0 errors in branch files.

## Done
Everything in the brief's build list. Build and local walk are complete.

## Left
1. **Open the PR.** The worker could not: `gh pr create` is refused in the cloud session and the ticket forbids `gh api`. Title: `feat(ui): computer layout for the home list and event page`. The body is below; its first two sections passed both PR body checks.
2. Add the Vercel preview URL to the body (needs owner: the worker had no way to read it).
3. PR checks have not run, because there is no PR yet.
4. main moved 3 commits after the merge; a trial merge is clean.
5. Another session pushed 3aa3442 (title kept off the screen edge, side panel named) while this one ran. The walk, browser suites and CI table below predate it; after it, only tsc (0 errors) and the ticketsBlock, pickDate and bentoCellContract tests were rerun.

## PR body

## Summary
- From 1024px wide the home page shows the list beside the map with a big day number, and the event page shows its answers in a side panel. Copied from the owner-approved drawing in prototype/desktop-layout/.
- Below 1024px nothing changes.

## Verified on real data
- Shapes surveyed: read-only counts on prod, London, next 90 days: 325 home rows, 0 undated, 3 cancelled, up to 6 a day; events by format: course 2, festival 7, recurring 30 plus 3 cancelled; 0 without venue coordinates; payment door 30, ticket_link 2, both 1, none 6; ticket types on_sale 18, draft 9, paused 9.
- Checks run: walk with made-up data at 1280, 1024, 1023, 390 and 320; panel tests for every bar state; tsc; per-job table below.
- NOT verified: prod data rendered in the browser (the walk used made-up data), Vercel preview, Lighthouse, signed-out join popup.

## Phone QA
- Sizes checked: 390x844, 320x700, 1023x844
- Walked: home and event cases (normal, long venue, no address, promo, past, cancelled, paused, long text, how to pay, no venue, course, buy, sold out, closed). 390 screenshots against origin/main match apart from the animated title area, which also differs between two runs of main.
- Not verified: a real phone

Before merge: Lighthouse and doc-weight were not run, and several checks and tests already fail on main (table below).

## Changes beyond the drawing
- Footer: the drawing's no-bar footer rule lost to the existing bar rule (110px gap on computers); its selector is now stronger. FestivalDetail keeps its padding.
- matchMedia is guarded in panel.ts (24 event page tests crashed without it).
- The event page class order keeps `mx-auto w-full max-w-[430px] px-2` together, which tests/bentoCellContract.test.ts reads.
- The big date is hidden from screen readers (the day header is still read) and says "Date TBC" for an undated group.
- pickDate.test.tsx: its "0 events" lookup now ignores the big date, which jsdom cannot hide with CSS. It is a ninth file (brief said 8).
- The brief's src/test/ticketsBlock.test.tsx is src/modules/event-page/bento/__tests__/ticketsBlock.test.tsx. No 430px pin needed changing.

## Build rules
1, 2, 3, 6, 7: n/a (no save, data call or guard changed). 4: walk cases past, cancelled, paused, no venue, long text; undated group guarded, no test. 5: the bar's other caller is FestivalDetail, which passes no panel (test "no panel").

## CI job results (local, compared with main at 6e7a28b; run before 3aa3442)
| Job / step | Result |
| --- | --- |
| tsc, integrity, legacy guards, onboarding guard, image widths, mojibake, knip, hook lint, dancer isolation, BOM | pass |
| p3-refusal-reasons, lint:architecture, rpc-typing, wallclock-brand, images (strict), lint chain | fail, same output as main |
| bundle-budget, first-load-requests, lazy-route-css | fail the same on main |
| build, chunk-cycles, budget self-tests | pass |
| unit tests | full run before the matchMedia fix: 15 files failed; those files rerun after it: 17 tests fail, the same ones as on main |
| e2e smoke | 153 pass, 3 fail (ambassador-queue, also fails on main) |
| e2e P3 | 135 pass, 26 fail, the same tests fail on main |
| phone suite | 269 pass, 119 fail; all fail on main too except 8 teachers-city tests, which passed 16/16 on rerun |
| lighthouse, doc-weight, preview jobs | not run |

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiDA16eYWN4WS8rrmtC
