Signed-out visitors on home, classes, parties and weekday pages see the Poster join card (design 6). Each new account records its first page and outside site. PR #3679.

**Waits on the admin job.** Production has no `record_signup_source_v1` and does not yet allow the `join_*` count steps (read 2026-12-26). Until both exist, the calls fail silently and nothing visible changes.

**For the owner**
- The mockup's headline painted over the card's Close button, so it could not be tapped. The button now has `z-10`; no other class or word differs from the mockup.
- On home the card sits above the full-height map screen, so home scrolls while the card shows.
- Only `prototype/join-ask/` is deleted. The rest of `prototype/` belongs to other work.
- Over the brief's size (14 files, 400 lines): 19 files and about 610 lines, roughly half of them tests and docs.
- One line added to Privacy. `PRIVACY_VERSION` is not bumped.
- The emailed sign-in link now carries the join parameters, because it opens in a new tab (`useEmailCodeSignIn`).

**Tests changed**
- `trackAuthStep.contract.test.ts`: pinned step count 39 to 44 (five `join_*` steps).
- `small-queue-gaps.phone.spec.ts` "home fits the screen": now runs as a visitor who closed the card. The assertion is unchanged; the `/` bottom-gap spec still runs with the card up and passes.

**CI steps run in the cloud sandbox**

| Job / step | Result |
|---|---|
| unit (`test:unit`, before merging main) | 43,927 passed, 17 failed: live-database contract tests (no network) and a temp-folder precondition in `integrityCouldNotRun` |
| unit after merging main (lib, components, hooks, pages, app) | 8955 passed |
| tsc | 0 errors |
| knip, dancer-area isolation, mojibake, integrity, bom, hook lint | pass |
| integrity job: legacy tables and RPCs, image widths, workflow artifacts, p3 specs, entry points, going RPCs | pass |
| onboarding write doors, lint:architecture, images, p3 refusal reasons | fail the same way on main |
| rpc typing, wallclock brand | fail the same way on main |
| ci wallclock budget | not run: needs GitHub environment |
| bundle budget: chunk cycles | pass |
| bundle budget, first-load requests, lazy route CSS | fail or cannot measure the same way on main |
| phone QA (5 specs that visit these pages, 390 project) | 26 failures also on main; the 1 new one is the home spec above, fixed |
| phone QA (all other specs) | not run to completion (longer than the sandbox limit) |
| build smoke | 14 passed, 22 failed, the same 22 as main |

No Vercel preview: `claude/*` branches get none.

## Verified on real data
- Shapes surveyed: production read-only: `record_signup_source_v1` is absent; the funnel step constraint has no `join_*` names.
- Checks run: the table above; unit tests for entry types, secret-bearing paths, own-host referrers, account age, account swap, retry at next open and failed calls.
- NOT verified: a real sign-up writing a row (the database function does not exist yet); a real emailed link.

## Phone QA
- Sizes checked: 390x844 and 320x844, nothing spills sideways.
- Walked: card on /, /classes, /parties, /bachata-london-monday, /city/london-gb; Join free to /auth; reload; code step; reload; 8-digit code; back on /classes; the source save and counts; Close then reload. Fake database.
- Not verified: a real phone; iOS Safari; the production build of these pages with real events.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiDJFwSbVCk4hJ5CSij
