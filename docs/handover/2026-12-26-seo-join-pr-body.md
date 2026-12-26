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

**Fix round (fix-of this PR, head `8e86486`)**
- After anyone has been signed in during a page load, the join link carries only the current page. After a sign-out the held referrer is set to `internal`, so a reload cannot bring it back.
- An event's own address counts as `event`, and the hop to www `/auth` carries type, path, outside referrer and utm in the link.
- `utm_source` is lower-cased and cut at 40 characters, the path at 120. `?from=tonight` alone is no longer read as a join link.
- The duplicate `pageLoad` import (a tsc error) is gone. tsc run on 8e86486: 0 errors in branch files.
- Outside the brief's file list: one hook line in `useAuth.tsx` and one in `app/lib/eventHostForward.ts`. About 190 lines against a cap of 150, mostly tests.
- Test changed: the hand-set "held referrer" case in `joinAsk.test.ts` is replaced by one that crosses hosts (`signupSource.test.tsx`). The 7 new cases failed on the unfixed code.
- For the owner: an organiser's own address (if switched on) looks the same as an event's to the browser, so it would also count as `event`.

**CI steps run in the cloud sandbox (on 8e86486)**

| Job / step | Result |
|---|---|
| unit (`test:unit`) | 43,972 passed, 17 failed: live-database contract tests (no network) and `integrityCouldNotRun` |
| tsc | 0 errors |
| knip, dancer-area isolation, mojibake, integrity, legacy tables | pass |
| lint chain | 8 of 40 links fail; all 8 also fail on main |
| build, chunk cycles | pass |
| bundle budget, first-load requests, lazy route CSS | fail or cannot measure here (not compared with main this round) |
| phone walk of /classes and /parties (fake database) | pass at 390 and 320 |
| e2e smoke, full phone QA | not run this round |

## Verified on real data
- Shapes surveyed: production read-only in the first round: `record_signup_source_v1` is absent; the funnel step constraint has no `join_*` names. Not repeated in the fix round.
- Checks run: the table above; unit tests for sign-out then sign-up, event address arrivals and the hop to www, field limits, the map's `from=tonight`, secret-bearing paths, account age, retry and failed calls.
- NOT verified: a real sign-up writing a row (the database function does not exist yet); a real emailed link; a real hop from an event address to www (unit tested only); a full page load of `/auth` on an event address by a redirect that skips the app's own link handling, which carries no source.

## Phone QA
- Sizes checked: 390x844 and 320x844, nothing spills sideways.
- Walked: first round: card on /, /classes, /parties, /bachata-london-monday, /city/london-gb; Join free to /auth; code step; 8-digit code; the source save; Close then reload. Fix round: /classes (with utm, and with `from=tonight`) and /parties, Join free, reload on /auth. Fake database.
- Not verified: a real phone; iOS Safari; an event's own address in a browser; the production build of these pages with real events.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiDJFwSbVCk4hJ5CSij
