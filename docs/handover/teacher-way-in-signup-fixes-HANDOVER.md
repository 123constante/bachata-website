# Teacher way in: sign-up fixes (P773, P774, P776, P777)

Branch `claude/teacher-way-in-signup-fixes`. Ticket dt_1f69dc92ae58.

- Done: see the inventory beside this file.
- tsc run on 636cd42: 0 errors in branch files.
- Left: PR merge (never by the worker); CI results.
- Not done, outside the folder: sign-in code wording; teacher way in partner sheet; city rows (admin repo).

## PR body

## Summary
Teacher way in: sign-up fixes P773, P774, P776, P777. Poster sign-up only (flag off: unchanged).

- P773/P774: the city step shows the two #3811 lines (unlisted town; what is coming and who sees name, city and photo).
- P776: phone Back goes one question back and stays in sign-up; a never-answered partner question is asked on resume (read from `my_profile_missing_v2`); "No" is not asked again.
- P777: years = 11 rows plus one list for earlier years; partner is yes/no only (stored partner details are left alone); a refused Instagram name shows the name rule's words and Skip stays; styles and city empty lists offer Try again.

Inventory: `docs/handover/teacher-way-in-signup-fixes-INVENTORY.md` (the brief said `docs/design/`, which the required isolation check refuses).

**Tests changed, and why:** `tests/client/onboardingPoster{Picks,PhotoBio,Drafts}` pinned the behaviour this brief removes (second partner form, Skip hidden on a bad link, "paste the full address" for a name, 77 year rows). They now assert the new behaviour; the partner-sheet tests render the component directly, because the teacher way in still opens it.

**Not fixed here (outside `src/modules/dancer-app/`):** the sign-in code screens' old link/expiry wording; the teacher way in's own partner sheet; city rows and match-inside-name (admin repo).

**Known minor points from review:** on the finished screen the first Back press does nothing visible; the reminder's "Welcome back" list can omit the partner question; Back from photo can show a partner question that was skipped going forward (that is where "No" can be changed).

## Verified on real data
- Shapes surveyed: read-only counts of partner answer x photo on dancer profiles: never answered and no photo 148, never answered with photo 218 (not re-asked), answered No 10, Yes 38; server functions for the answered mark and the partner save read.
- Checks run: dancer-app, teacher-way-in and tests/client vitest 237 files / 5260 passed; full test:unit before the last commit (only poster tests since updated, plus live-network contract tests and integrityCouldNotRun, which fail in this sandbox); tsc, hook lint, knip, mojibake, isolation, integrity; browser walk at 390x844 and 320x568 with mocked RPCs.
- NOT verified: no real phone; no live sign-up against production; Back gesture only in Chromium; CI results.

## Phone QA
- Sizes checked: 390x844 and 320x568
- Walked: city (no match and pick), lead, styles, years with an earlier year, phone Back twice, reload, partner Yes, photo step; no sideways scroll.
- Not verified: real iOS or Android device; styles Try again with a really failed download.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiBocjHQJz88KTPLM5X

## Not opened: the PR

The worker could not open it: `gh pr create` is refused in this session and the task forbids `gh api`. Open it from
this branch with the body above. Preview URL not retrieved: api.vercel.com is blocked from the session.
