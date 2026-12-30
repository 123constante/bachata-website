# Handover: event page top, approved drawing built (PR #3869)

Branch `claude/event-page-top-draw`. Brief: `docs/briefs/event-page-top-draw.md` v2.

## Left to do (the worker could not do these)
- PR #3869 still has its old title/body and is still a draft. This session may not use `gh api`, and `gh pr` is refused. Paste the body below, set the title, mark it ready.
- Preview URL: not fetched (api.vercel.com is blocked by the session network policy). Needs owner or orchestrator.
- Venues pinned strip (not edited, as briefed): `headerHeight` in `VenuesScreen.tsx` reads `--app-header-h` from `:root` (114px), but the pinned strip sits at 48px while row 2 is hidden. Read from the code only: the strip pins about 66px early and the restore scroll is off by the same. Needs a change there.
- `StatusScreen.tsx` has its own `106px` min-height class (not a listed file). It only matters on a page long enough to hide row 2.
- One `/code-review` round (CLAUDE.md) was not run.

tsc run on the merge of origin/main into bacc8ed: 0 errors in branch files.

## PR title
feat(event): new event page top, About, Schedule, raffle machine; phone nav row 2 hides on scroll

## PR body

Builds the owner-approved drawing (`prototype/event-top`). Look only: no new saves, no SQL, no switch.

- Views copied from the drawing over the app files; added only a `ResizeObserver` guard.
- Weekend day bar and the phone full-height shells follow the hidden nav row.
- Removed because the new views orphan them (knip is red otherwise): `PeopleStack.tsx`, `DescriptionModal.tsx`, the `DrawerPortal`/`DrawerOverlay` exports, `ORGANISER_LEVEL_LABEL`. This puts the diff over the brief's file and line size.
- As drawn, these words are gone: "Organiser says:", "Tap to enter", "The more draws you're in...".

### Tests changed
The raffle now enters by a handle with a spin, so tests use reduced motion (at once), plus one test for the spin. "You're in" tests assert no handle in place of the removed "more chances" line. Level tests assert the plain level line; the 12px floor now excepts the 11px section label pill. Action boxes are asserted as Add to calendar then Get directions. New: `descriptionFullTextServerHtml.test.tsx`.

### Tap table
| Button | Destination | prototype/OLD |
|---|---|---|
| Nav search, logo, menu, Raffles, Dancers, Community, Profile | unchanged targets | prototype |
| Flyer | flyer viewer | prototype |
| Venue | venue page (when it has one) | prototype |
| City / promo code | /city/london-gb / copies the code | prototype |
| Date | calendar sheet (not on past dates) | prototype |
| Add to calendar | calendar options | prototype |
| Get directions | maps, new tab | prototype |
| Read more / Show less | opens and closes the text in place | prototype |
| Day tabs | that day's programme | prototype |
| Teacher / DJ with a page | their profile | prototype |
| Teach this | existing claim flow | prototype |
| Raffle handle | spin, then today's entry dialog | prototype |
| Winner chip / See who won | dancer page / /raffles | prototype |

### Six situations
| Situation | Result |
|---|---|
| Signed out | as drawn; raffle entry unchanged |
| No signal | unchanged logic; retry note and no handle when the WhatsApp check is down |
| Reload or Back | row 2 shows at page top; "You're in!" kept (tests) |
| Second save | n/a, no new save |
| Account type | same for all; Teach this unchanged |
| Off or not loaded | raffle hidden; About hidden when empty |

### Checks per CI job (run locally)
| Job / step | Result |
|---|---|
| typecheck (`npm run typecheck`) | pass |
| check:rpc-typing, check:wallclock-brand | red, same on main |
| integrity guard, legacy-tables, legacy-program-rpcs, onboarding write doors | pass |
| lint:architecture, check:images (strict), P3 refusal reasons | red or cannot run, same on main |
| lint chain | 7 of 40 links red, same on main |
| image widths, mojibake, BOM, knip, dancer-area isolation | pass |
| unit tests (4 shards) | pass except live-database contract tests (network blocked) and integrityCouldNotRun (5 fail on main too) |
| e2e smoke (208) | account-settings, ambassador-queue and photo failures also fail on main; two profile-dash-walk failures passed on rerun |
| e2e p3 | not run |
| build, chunk cycles | pass |
| bundle budget, lazy-route CSS | red, same on main |
| first-load requests, doc weight, lighthouse | could not run locally |

Preview: not fetched (Vercel API blocked from the worker).

## Verified on real data
- Shapes surveyed: from the brief, 2026-12-29: 1,300 upcoming nights; programme max 16 items; 153 with up to 4 rooms; 1,977 of 3,113 classes with no level; 2,013 with no teacher, max 10; DJs max 3; About 200-3,574 characters, 1,248 with lists; raffle on 806
- Checks run: unit tests, typecheck, build, the CI table above; browser walk of the drawing harness with the real app views and made-up data in those shapes
- NOT verified: live data in a browser; this session ran no queries of its own

## Phone QA
- Sizes checked: 390x844 and 320x640, every harness case, no sideways spill and no page errors
- Walked: nav row 2 hide and return, raffle handle pull to entry dialog, About opened
- Not verified: a real phone, the preview deployment, the weekend day bar and status screen with row 2 hidden, the Venues pinned strip

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiEz1dqfVU4D6RUMtcV
