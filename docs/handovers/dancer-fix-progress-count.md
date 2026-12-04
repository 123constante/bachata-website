# Handover: dancer-fix-progress-count (brief 5, F6/F7/F8/F12)

Branch `dancer-fix-progress-count`. Switch `VITE_ENABLE_DANCER_PROGRESS_COUNT` (OFF = unchanged). PR NOT opened: this worker was told never to run `gh api`, so the owner/orchestrator opens it from the compare link with the body below.

## PR body (passes check-pr-real-data-verified + check-pr-phone-qa)

## Summary
Behind `VITE_ENABLE_DANCER_PROGRESS_COUNT` (off):
- F6: the dancer row on Your areas states the server strength `missing[]` count, the fact Me and Home show (`thingsLeftWords` in `dancer-app/api/nextStep.ts`, the one mapping). Words: "One thing left: <step>" / "N things left". Teacher, DJ rows and the organiser `requiredLeftText` output are unchanged. Readers without the dancer profile (account home row via `accountAreasWords`) say "Not finished" instead of the disagreeing wizard count. The Switch sheet lists no dancer row; ContinueAsPage reads no status words.
- F7: the step sentence is plain: "One thing left: Add when you started dancing." / "3 things left. Next: Add when you started dancing." Never "towards 100%".
- F8: Home with 0 nights shows one zero, not "0 nights out" beside "0 this year".
- F12: a dancer who already answered the sign-up questions and opens `/app/welcome` (old cards flow) leaves through OnboardingScreen's `leaveFor` to `/app/home`; unfinished dancers still see the questions; a `?step=` deep link and the photo hand-off return (session mark set when the setup began with a question) still show the cards. The V3 onboarding flow is untouched.

Files beyond the brief's five: `YourAreasPage.tsx` (unavoidable: it must read the dancer profile, Me's own cache key) and `scripts/dancer-area-isolation-allowlist.json` (unavoidable: a dancer-area PR may only change outside files that are seams, so `areaStatus.ts` and `YourAreasPage.tsx` are added as seams with notes). ORCHESTRATOR: mirror those two seams into briefs/dancer-rebuild-INTERFACE.md section 5. Tests went into the brief's table file plus one case each in the existing Home and onboarding screen test files.

Preview URL: see the Vercel bot comment on this PR (no VERCEL_TOKEN in this worker).

## Verified on real data
- Shapes surveyed: read-only SELECT of `_dancer_strength_v1` over every dancer profile in prod (2026-12-04), counts only: 100% none missing (9); 90% bio_social only (22); 80% started_year+bio_social (5) or styles (3); 70% started_year+styles+bio_social (32, the test-dancer bug shape); 55% role/photo next with 2 to 4 missing (82); 40% (46); 25% (26); 10% all 7 missing (25).
- Checks run: table test (areasConsistency.test.tsx) over every surveyed shape x Your areas row (rendered) x Me card x Home line, run FIRST against unfixed code (13 failures incl. the 70% shape reading "5 answers left"), all pass with the fix; vitest src/modules/areas + src/modules/dancer-app + tests/client/dancerApp* = 3405 passed; tsc --noEmit 0 errors; check:mojibake clean; check-dancer-area-isolation OK.
- NOT verified: npm run pre-ship, full npm run test:unit, test:e2e, lint chain and every CI job were not run locally; PR checks not seen (worker cannot read GitHub); switch-on behaviour on a real signed-in prod account.

## Phone QA
- Sizes checked: 390x844 not walked (no signed-in dancer session or switch-on preview available to this worker)
- Walked: none in a browser; /app/home, /app/me, /account/areas, /app/welcome covered by rendered jsdom tests only
- Not verified: the browser walk at 390x844 of /app/home, /app/me, /account/areas, /app/welcome with the test dancer (missing "dancing since") on a switch-on preview

## Left / next steps
1. Open the PR from https://github.com/123constante/bachata-website/pull/new/dancer-fix-progress-count with the body above.
2. Set `VITE_ENABLE_DANCER_PROGRESS_COUNT=true` on a preview, walk the four screens at 390x844 with the test dancer.
3. Run `npm run pre-ship` and confirm every CI job green.
4. Mirror the two new seams into the INTERFACE doc.

## Round 2 (review of bfc28c090 said FAIL)
- Account home's Your areas row now reads the same cached dancer profile (`useDancerForAreas`, Me's `myDancerEditKey` entry) and passes it through `accountAreasRowWords` / `accountAreasWords` to `areaStatus`, so it uses the same `thingsLeftWords` as Your areas. A 100% strength dancer with an incomplete wizard row reads "Complete" on Your areas and account home names no dancer. The row waits (no sublabel) while that profile loads.
- Your areas: while the dancer query is pending the dancer row shows no words (no "Not finished" that flips). Switch off: the query is disabled and never counts as pending, nothing changes.
- Table test: each surveyed shape now also asserts account home words == Your areas words == Me/Home count (rendered AccountAreasRow too). Also fixed 3 pre-existing tsc errors in that test file.
- Seams added to the isolation allowlist: `useDancerForAreas.ts`, `AccountAreasRow.tsx`, the test file, this doc. ORCHESTRATOR: mirror into briefs/dancer-rebuild-INTERFACE.md section 5.
- KNOWN, left alone per brief: the OnboardingScreen unmount-marker issue.
- Checks: vitest src/modules/areas + src/modules/dancer-app 2459 passed; tsc 0 errors in touched files (other files have pre-existing errors); check:mojibake clean; check-dancer-area-isolation OK.
- Not verified: the new table-test rows against unfixed code, 390x844 browser walk, pre-ship, CI.
