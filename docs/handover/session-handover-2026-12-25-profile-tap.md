# Handover: profile-tap (ticket dt_180baa17859b), 2026-12-25

Branch `claude/profile-tap-mockup`. The PR is opened by the bot after a push; its number was not readable from this session.

## Done
Everything in the brief's "What to build", with tests. Results per check: `docs/handover/profile-tap-pr-body.md`.
tsc run on the final code: 0 errors in branch files.

## Open
1. PR text: paste `docs/handover/profile-tap-pr-body.md` into the PR (the session may not use `gh api`, and `gh pr edit` is refused here). Add the preview URL.
2. Isolation allow-list: `scripts/dancer-area-isolation-allowlist.json` needs this PR's files (`npm run check:dancer-area-isolation` lists them). Orchestrator decision.
3. Lazy-CSS guard: allow `r4` and `r4NightRefundLook` in `scripts/check-lazy-route-css.mjs`, or accept as is.
4. `/code-review` was not run (context gate).
5. Not walked: Vercel preview, real account, poster-look dancer shell.

## Trap
Keep `useDancerArea` imported by the eager `RedirectIfAllowed.tsx`. Moving it to the lazy half changed the chunk split
into a cycle (supabase-client with lib-event-rules), and the BUILT app crashed on every page while dev, unit and e2e
stayed green. `npm run build && npm run check:chunk-cycles` shows it.

## Dark flash (ticket dt_1da9145911a6)
Done: the brief's patch plus the organiser `leave` path, the `/account/o` hop and Try again on a hanging fetch. tsc run on e1a8369: 0 errors in branch files.
Left: PR text is in `profile-tap-pr-body.md`; Review label gate is red (needs a label); Perf Budget, Architecture Guard and Typecheck had not run on this PR.

## Test types (ticket dt_2f980c1cff8e)
Done: the two `vi.fn` generics in `homeCodeFirst.test.tsx`. tsc run on 7eac4c7: 0 errors in branch files; that test file 6/6.
Red locally and also red on main bd9c7e5be: 8 lint-chain links (onboarding-write-doors, no-social-word, lint:architecture,
rpc-typing, years-dancing x2, wallclock-brand, journey-grid). `test:unit`: 17 failures in 5 files under `tests/`
(contract and integrity tests), 43534 passed. PR checks on GitHub were not read.
