# Organiser one look, job 3 of 3: handover

Branch `feat/organiser-look`. Brief: `prototype/venue-find/BRIEF-job3.md`.

**PR NOT OPENED.** `gh pr create` is refused in cloud sessions (GraphQL), and the worker prompt forbids `gh api`.
So CI has not run. The title and body to use are at the end of this file.

## Done
- Drawn files moved into their real paths: You, account, help, page, add page, switch, Switch pill, onboarding,
  sign-out line, hand over (both steps), Get paid. `origin/main` merged in first.
- Screens are copied as drawn. Outside them: the onboarding card face keeps `DeclinedRequestsCard` from main.
- Team line in You counts door helpers, with tests (also: no count while the read fails).
- `prototype/venue-find/spec/` deleted; every drawn file kept.
- Lazy-only route CSS: added `NightBody`, `media`, `sessionSheet`, `venueAdd`, removed the stale `p3`.
- Shared edit layer (`edit-in-place/parts.tsx`, `ContactCard.tsx`): the inline styles the drawing's CSS could not beat
  now take variables, with today's values as the fallback. Without this the page chips drew unevenly.
- 44px tap height kept on the 40px chips and back links by a hit area in `week.css` (looks unchanged).
- Parts of `GetPaidV2.tsx` nothing imports now are removed (knip).

## Changed on purpose by the drawing (tests updated to match)
- You, account, page, switch, hand over, help and get paid have their own back word and title, no top bar.
- Organiser Switch pill is a white chip, not orange.
- You: chips, fact lines and a bottom "Share my page"; "Add a page" card is now the title "Add another page".
- "Hand over first" now reads "Hand over first, then you can leave this page."
- Get paid: number above its label in two tiles; once connected the three steps are not listed.
- Flags `organiserLookYou` / `organiserLookTickets` no longer change You or You > Get paid.

## Six situations
Signed out: AuthGuard untouched. No signal: each screen keeps its error face with Try again. Reload / Back: routes
untouched. Second save: save code untouched (hand over double tap now tested). Account type: rules and links
untouched (existing role matrices pass). Off / loading: loading and switched-off faces drawn in the new style.

## Taps (all prototype)
| Button | Goes to |
|---|---|
| You: Organiser page / Team / Get paid / Account / Help / Switch page | the same routes as before, drawn screens |
| You: Add another page / Share my page | add page / share link |
| Account: Add a page / Hand over / Help | add page / hand over / help, drawn |
| Account: Account settings / Privacy / Terms | existing site pages (not organiser screens) |
| Account: Leave this page / Sign out | the existing confirm sheets |
| Page: pencils / Team / Share my page | existing edit sheets / team / share link |
| Switch: a page / other pages / Add a page | You for that page / that area / add page |
| Onboarding: Claim, Ask to join, Create a new page | the existing OrganiserSheet (not redrawn) |
| Hand over: person / Keep it / Hand over | confirm / back / Done screen |
| Get paid: main button / Add a ticket | Stripe / tickets |

## Checks (2026-12-25)
- tsc (`tsconfig.app.json`): 0 errors under `src/`.
- `npm run test:unit`: 43,696 pass; 17 fail in 5 `tests/` files that need the live database key or a missing tool (as in
  jobs 1 and 2). One more failure, the new hand-over double-tap test under load, was then fixed and its folder rerun (8/8).
- knip, dancer-area isolation, mojibake, app build: pass. Lint: 8 of 40 links red, the same count as earlier jobs found on `main`.
- Browser walk, 12 cases with made-up data, 390x844 light and 320 wide with the phone on dark: no sideways spill, no page
  error, no orange filled button.

## Not done / not verified
- PR, CI (all jobs, including `perf-budget`), Vercel preview, signed-in walk with a real account, any real save.
- The CI workflow that carries the lazy CSS check is noted in the script as disabled. Locally the check still lists
  other files as new, as `main` does; this branch adds none.
- First-load budgets: `check:bundle-budget` cannot run here ("no resolve.alias block", same before this job).

## Next steps
1. Open the PR with the text below, then read CI and fix any red that `main` does not have.
2. Owner phone test on the preview.

## PR title
feat(organiser): one look for every organiser screen

## PR body
```
## Summary
- Every organiser screen now uses the approved drawing (jobs 1 to 3).
- Look only: save code, request payloads, routes and rules are unchanged, except Home's "Set up payouts" card,
  which now needs a paid ticket (job 2).
- Tests that pinned the old look or words are updated to the drawn ones. Details: docs/handover/organiser-one-look-job*.md

## Verified on real data
- Shapes surveyed: none queried from production in this work; made-up data only (mockup fake client) plus the existing test matrices.
- Checks run: tsc (tsconfig.app.json), unit tests, knip, dancer-area isolation, mojibake, lint (8 links red, as on main), vite build, browser walk with made-up data.
- NOT verified: production data shapes, a signed-in walk, any real save, CI jobs before this PR.

## Phone QA
- Sizes checked: 390x844 light and 320 wide with the phone on dark (made-up data).
- Walked: You, organiser page, account, help, get paid, switch, add page, welcome, hand over (both steps).
- Not verified: a real phone, a real account, the preview deploy.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiEnd3RAWCoUznBgvfJ
```
