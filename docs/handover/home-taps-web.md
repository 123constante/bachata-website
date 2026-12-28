# Handover: home tap counter (dt_55525ca89dc3), PR #3856

Code head: c7004356c42676a09226b12dad820fa11a3f01f7. tsc run on c700435 (`npm run typecheck`): 0 errors.

## To do (owner or orchestrator)
The bot opened PR #3856 with a stub description. The worker could not edit it (`gh pr` is refused in the
cloud session and the task bans `gh api`). Paste the body below into the PR.

## PR body

## Summary
Counts taps on the public home page through `record_home_tap_v1`. Nothing a visitor sees changes; no new flag.

- Wired now: `open`, `map_touch`, `map_card`, `near_me`, `event_row`. The other six kinds are declared in the
  type only and will read zero until the next job adds their controls (as briefed).
- The live Near me word and event rows are drawn by files outside the brief (`PosterRow.tsx`, `cards.tsx`),
  so they are recorded from handlers in `AllEventsList.tsx` and `HomeMapShell.tsx`, not by attribute.
- `map_card` is also recorded from the map's tap handler; `map_touch` from a pointerdown on the small map.
- **Possible undercount of `event_row`:** all 52 live events have a slug that opens on its own sub-address, which is
  a full page change. The count is sent without `keepalive`, so a browser may cancel it while leaving the page.

## Verified on real data
- Shapes surveyed: read-only SELECT on prod: `record_home_tap_v1(text, text)` exists, anon and authenticated may run it, its 11 kinds match the type; event slugs by lifecycle status (live 52 of 52 open on a sub-address).
- Checks run: see the table below; browser walk at 390x844 and 320x844 on a dev server reading prod data, with every record call answered locally (nothing written).
- NOT verified: delivery of the count when a tap leaves the page on a real phone; rows appearing in `home_taps_daily`; bundle budget and first-load request guards (they cannot measure here, on main too).

## Phone QA
- Sizes checked: 390x844 and 320x844 (no sideways spill, 0px overflow)
- Walked: load, drag the small map, credit button, Near me twice, event row, Back, Open map, Back, tap on the map; each kind sent once per page load. Home page screenshots at 390x844 before (main) and after are pixel-identical.
- Not verified: a real phone; the Vercel preview; map tiles and event images (blocked in the sandbox).

## CI steps run locally
| Job / step | Result |
|---|---|
| typecheck, build, knip, dancer-area isolation, mojibake, hook lint | pass |
| integrity, bom, legacy tables, legacy program RPCs, going legacy RPCs, onboarding write doors, image widths, chunk cycles | pass |
| homeTaps unit tests (8) | pass |
| full unit tests | 17 fail in 5 files (contract tests and `integrityCouldNotRun`); the same 17 fail on main here |
| `npm run lint` | 7 of 40 links fail, the same 7 as main |
| bundle budget, first-load requests, lazy route CSS, p3 refusal reasons, doc weight, check:images | fail or cannot measure, same as main here |
| e2e smoke, Lighthouse, live-DB jobs | not run locally (no smoke spec loads the public home page) |

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiBk4RRHcHqxop1j9bX
