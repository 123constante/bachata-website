# Handover: festival no-rating (dispatch dt_07d68fb3bf9d)

Branch: claude/review-3916-r1. Code commit: 7fdf865 (fix(attendance): a festival night offers no rating link).

## Done
- series_format parsed (goingRpc.ts), carried onto Night (nightsModel.ts), isFestivalNight exported.
- MyAttendance.tsx: canRate false for a festival night; nothing else changed.
- Test: festival no link, party/class keep it, missing/null keeps it. Fails on unfixed code.
- tsc --noEmit: 0 errors. Nights + attendance tests: 246 pass. knip, dancer-area-isolation, mojibake: pass.

## Left
- PR not opened: `gh pr create` returned 403 (GraphQL unavailable from Claude Code sessions). Suggested `gh api` fallback not used (dispatch forbids gh api).
- Full `npm run test:unit`: 17 failing tests in tests/*.contract.test.ts (live RPCs) and tests/integrityCouldNotRun.test.ts (needs TS helper). Not confirmed as pre-existing on main.
- Browser walk at 390x844 and 320 not done.
- `npm run pre-ship` not run.
- Database PR adding series_format to get_my_going_v1 not yet landed.

## Next steps
1. Open the PR from claude/review-3916-r1 into main (body at /tmp/claude-0/pr-body-festival.md; both body checks pass on it).
2. Run the contract tests on main to confirm the 17 failures are pre-existing.
3. Walk 390x844 and 320 with prod-shaped data; update the Phone QA section.
