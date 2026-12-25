# Handover: five public-page bugs (P672 P674 P675 P678 P679)

PR #3625 (opened by the bot). Code head: bbb464b.

**Still to do:** paste the block below into the PR description. The cloud worker could not
edit it (`gh pr edit` is refused there and the task bans `gh api`), so the bot's TO FILL
body is still on the PR and the body checks stay pending until this is pasted.
Preview URL: not read (no network route to Vercel from the worker).

## PR body

## Verified on real data
- Shapes surveyed: production, read-only. 12 public festivals, all multi-day, none without a start or end, none with end before start, none running today. Teacher/dancer links: 65 websites (61 http/https, 4 bare), 49 Instagram (47 bare handles), 4 Facebook; no mixed-case scheme, no scheme-less "http..." value and no spaces today.
- Checks run: tsc run on bbb464b (npm run typecheck): 0 errors. npm run test:unit on bbb464b: 42878 passed, 17 failed in 5 files that need network or this sandbox cannot run; the same 17 fail on a clean origin/main. Knip, dancer-area isolation, mojibake, integrity guard, legacy tables, legacy program rpcs, build: pass.
- NOT verified: real production pages (no network route); e2e smoke; bundle budgets; a real sign-in round trip.
## Phone QA
- Sizes checked: 390x844 and 320x844, local dev server with a mock database
- Walked: /festivals (running, ended and future festival) and /teachers/:id with the teacher page switched on (odd links, failed appearances read, Try again 44px); nothing spills sideways
- Not verified: a real phone, the production switches, the sign-in return (tests only)

## Bugs and tests

| Bug | Result | Test |
|---|---|---|
| Running festival vanishes | fixed | festivalsList.upcoming.test.ts |
| Countdown "Now!" from 01:00 | fixed in FestivalHub. festivalCountdown.ts was already right for date keys: unchanged | FestivalHubCountdown.test.tsx |
| Failed read looks empty | fixed, offline too | ProfileEventTimeline.error.test.tsx |
| Teacher links | fixed, also in the shared helpers below | TeacherProfileLinks.test.tsx, url.safeExternalHref.test.ts |
| Old sign-in return path | fixed | AuthCallbackStashClear.test.tsx |

Six situations: signed out unchanged; no signal shows error with retry; reload of the callback keeps the URL or stored page (second row of AuthCallbackStashClear); second save n/a; account type n/a; festival with no end date is one day.

**Changed test:** one row in tests/regression/today/authCallback.today.test.tsx expected the stored path to stay after a URL returnTo. That is the bug the brief asks to fix, so the row now expects it cleared.

**Beyond the named files:** url.ts had the same scheme test as the teacher page, and so did djFormat.normalizeUrl (teacher and DJ templates) and linkRules.linkRenders (a copy pinned to url.ts by a test). The template website label strip is now case-insensitive.

**Seen, not fixed (older):** an Instagram value like instagram.com/name gets the instagram.com prefix twice; the classic teacher page labels a bare handle "@instagram".

## Checks per job (run locally on bbb464b; GitHub results not readable from the worker)

| Job / step | Result |
|---|---|
| unit tests | 17 fail, same as main |
| typecheck (npm run typecheck) | pass |
| typecheck: rpc-typing, wallclock-brand | red on main too |
| architecture guard: integrity, legacy tables, legacy rpcs, mojibake | pass |
| architecture guard: lint:architecture, check:images strict | red on main too |
| knip, dancer-area isolation, build | pass |
| e2e smoke | not run |
| bundle budget script | fails reading vite.config.ts (file unchanged here) |
