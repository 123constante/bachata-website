# Handover: buyer-name-web (dt_40a8651a4bcb)

Brief: `docs/briefs/buyer-name-web.md` on branch `brief/buyer-name-web` (v2).

## Done
- `useBuyerFirstName.ts` (new): reads `get_my_buyer_name_v1` once via `rpcLoose` (no args) when enabled at mount; error, throw, missing function, null, blank, non-string or >40 chars = null.
- `PosterName`: reads only when there is no stored `first_name` and no kept name draft; fills the box only if the person has not typed (typed-then-cleared counts); pre-fill writes no draft; title "Is this your name?" / line "From your payment. Change it if it is wrong." stay while editing. Button, validation, save and error handling unchanged.
- `tests/client/onboardingBuyerName.test.tsx`: 12 cases (all brief item 7 cases + blank/non-string/throw).
- Walk at 390x844 (temporary local harness, mocked RPC): pre-filled + one tap saves {first_name:'Maria'}; missing RPC = today's screen; failed save keeps "Maria"; typed-before-answer keeps "Ana"; Continue at y=760 in every state, no horizontal scroll, no console errors.

## Left / next steps
- PR not opened by this worker: the task forbids `gh api` and no other PR path exists here. Open it from `claude/buyer-name-web` with the body in the session (labels as in the task).
- `get_my_buyer_name_v1` does not exist in prod yet (pg_proc count 0, 2026-12-22): until the admin job ships it, every user sees today's screen (tested).
- `npm run lint`: 7 links red, all in files this PR does not touch (pre-existing on main): check:no-social-word, lint:architecture, check:rpc-typing, check:years-dancing-formatter(+self-test), check:wallclock-brand, check:journey-grid.

- tsc run on c982ae3: 0 errors in branch files.

## PR body (passes check-pr-real-data-verified and check-pr-phone-qa)

````markdown
## Summary
Pre-fills welcome step 2 (name) with the Stripe buyer's first name from `get_my_buyer_name_v1`, so a ticket buyer approves it with one tap. Brief: `docs/briefs/buyer-name-web.md` (v2). Inventory coverage: 12/14 (2 GAPs: admin app name step not inventoried, admin repo not in session; public page has no new field).

- `useBuyerFirstName.ts` (new): one read via `rpcLoose`, no args; error / missing function / null / blank / non-string = today's screen.
- `PosterName`: reads only with no stored `first_name` and no kept draft; never replaces typed text (typed-then-cleared counts); pre-fill writes no draft; pre-filled title "Is this your name?" and line "From your payment. Change it if it is wrong." Button, validation, save and errors unchanged.
- Tests: `tests/client/onboardingBuyerName.test.tsx` (12 cases).

`get_my_buyer_name_v1` is not in prod yet (pg_proc count 0): until it ships, every user gets today's screen.

Preview: Vercel preview for `claude/buyer-name-web` (URL not fetched; no VERCEL_TOKEN in this session).

## Verified on real data
- Shapes surveyed: prod read-only SELECT 2026-12-22: dancer_profiles 376 rows, 75 with null first_name (these trigger the read), 0 blank, 10 with padded first_name (non-null, so no read), 0 over 40 chars; get_my_buyer_name_v1 absent in pg_proc (error path = today's screen, tested).
- Checks run: vitest onboardingBuyerName (12) + all onboarding suites (31 files, 339 tests) green; npx tsc --noEmit 0 errors; npm run check:mojibake clean; npm run lint: 7 links red, all in files this PR does not touch (pre-existing on main).
- NOT verified: the real RPC against a real buyer (it is not in prod yet); full npm run test:unit and test:e2e not run; PR checks not observed.
## Phone QA
- Sizes checked: 390x844 (local harness, mocked RPC, poster look).
- Walked: pre-filled "Maria" then Continue saved {first_name:'Maria'}; missing RPC showed today's title and empty box; failed save kept "Maria" with Try again; typing "Ana" before the answer kept "Ana"; Continue at the same y=760 in every state, no horizontal scroll, no console errors.
- Not verified: real device; the full /app/welcome flow on a Vercel preview with a signed-in buyer.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiCypvG4fvTxBs8f6e5
````
