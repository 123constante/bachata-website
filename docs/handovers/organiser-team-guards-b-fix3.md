# Handover: organiser guards B FIX 3 (PR #2943, branch claude/organiser-team-guards-b)

Brief: `docs/briefs/organiser-team-guards-b-fix3.md` on `brief/organiser-team-guards-b-fix3` (sha 74b9cec4).
Code commit: fb33d6b. Flag `organiserGuardsB`, default OFF; flag off = today exactly.

## Done (all six findings)
1. OrgSheet own-page guard now counts every page in `myPages` (owned OR managed), as migration 20261126013008 does. Tests: manager-only (p2 run, protected; p1 removable) and owner p1 + manager p2 (exactly one protected, the last of yours in the list).
2. getPaidGuardsB: payouts true/undefined/null and flag-off cases also assert `tix-hub-go` absent; flag-off case now runs with nudge V2 on. Mutation-proven: forcing `more` true reds all 8 of those cases.
3. Payouts-off hub (both looks): step 3 "Come back here: you're done" is not ticked (`hubStepsOf` in GetPaidV2, used by both bodies).
4. Home/Tickets "more" card hidden while selling is switched off (`flags.organiserTicketing` off: its "You can still sell tickets" would be untrue). Plus: Get paid hub now shows "Payments are not switched on yet" when the Stripe press comes back not_configured, so that screen is never silent. NOTE: the press-time "not_configured" signal lives in `useStartOnboarding` state on the Get paid screen only; Home cannot know it before a press without touching `tickets/data.ts` (not in the brief).
5. Ask the team: no share and no clipboard (or clipboard refused) shows "Copy this and send it to the team: Can you take over <event>?".
6. PeopleGroup.tsx committed blob back to CRLF: diff vs main is now 9 lines (8+/1-).

## Checks run
- Touched tests: 3 files, 28 tests green; every new test run against f49614f code first (9 red there).
- `vitest run src/modules/organiser/p3`: 295 files, 9539 passed, 2 skipped.
- tsc run on fb33d6b: 0 errors in branch files (0 errors overall).
- eslint on touched files: 0 errors (warnings only, react-refresh; one new: `hubStepsOf` export in GetPaidV2).
- `npm run check:mojibake`: clean.
- `npm run lint`: 32/36 links green; 4 red (onboarding-write-doors, no-social-word, lint:architecture, rpc-typing) — every finding is in a file this PR does not touch, i.e. red on main too.

## Not verified / needs owner
- PR #2943 body NOT updated: `gh pr`/GraphQL is refused here and the task forbids `gh api`. Paste the block below into the PR body.
- Vercel preview URL: Vercel API unreachable through the sandbox proxy. needs owner: preview URL.
- Browser walk at 390x844: not done (flagged organiser screens need a signed-in organiser on the preview).
- PR checks per job: not readable from here (no gh).

## PR body block (validated with check-pr-real-data-verified + check-pr-phone-qa)

```
## Verified on real data
- Shapes surveyed: no new survey in fix3; shapes are the Stripe row payouts_enabled true/false/null/missing and myPages owner-only / manager-only / owner+manager, all covered by table tests.
- Checks run: touched tests (28) green and red on the unfixed code first; vitest src/modules/organiser/p3 (9539 passed); tsc 0 errors; eslint 0 errors on touched files; check:mojibake clean; npm run lint 32/36 links green, the 4 red links fail only on files this PR does not touch.
- NOT verified: browser walk on the Vercel preview; PR checks per job; no prod Supabase survey in this round.
## Phone QA
- Sizes checked: 390x844 not walked in this round (no preview URL reachable from the sandbox).
- Walked: none in fix3; changes are small and covered by render tests.
- Not verified: Own-page tile and Ask the team fallback, Get paid hub with payouts off, Home card with selling switched off, on a real phone.
```
