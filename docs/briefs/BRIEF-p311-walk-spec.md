# BRIEF: P311 walk spec (raffle winner photo failure is logged)

Branch to push to: claude/p311-raffle-photo-log (existing PR website#2780). Add ONE file, max 150 lines. No app code change.

Goal: a Playwright spec tests/e2e/raffle-photo-failure-walk.spec.ts, viewport 390x844, that proves in a real browser:
1. Open /raffle/win/<fake-token> with the token lookup and any other Supabase calls mocked (page.route) as a valid won state, then reach the photo step (src/modules/raffle-win/profile/PhotoStep.tsx; read screens/ and ProfileSteps.tsx for the path).
2. Pick a small valid image file; make the R2 upload request (see src/lib/uploadToR2.ts) fail (route.abort and, second case, 500).
3. Assert: the red error text shows, typed input on earlier steps is kept, AND exactly one POST to the report_client_error_v1 RPC fires with p_message starting "Error: raffle_photo:upload:" and containing no file name, user id or token.
4. Screenshot to test-results/.
Rules: copy mock style from an existing spec in tests/e2e (e.g. organiser-home.spec.ts). Do NOT add the spec to the package.json test:e2e list. Run it once locally on the Dell via dell-run; report pass/fail honestly. Not verified list goes in the PR comment.

Size: 1 file, 150 lines
Design: none, test file only (no screen change).
