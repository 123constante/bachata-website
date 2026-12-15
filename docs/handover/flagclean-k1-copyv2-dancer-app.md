# Handover: flag cleanup K1 (raffleWinCopyV2 in dancer-app home raffle card)

Brief: docs/briefs/BRIEF-flagclean-k1-copyv2-dancer-app.md (branch brief/flagclean-k1-copyv2-dancer-app)

## What changed (ON is now the only behaviour)
- `src/modules/dancer-app/screens/home/RaffleDoorView.tsx`: removed the "Turn your screen brightness all the way up" paragraph (was hidden when ON) and the now-unused `Sun` and `flags` imports.
- `src/modules/dancer-app/screens/home/homeRaffleWin.tsx`: removed the `gt-safe` "Your code never runs out" paragraph (hidden when ON) and the now-unused `ShieldCheck` import. `flags` stays (still reads `homeGoldenLook`).
- Tests (dancer-app only):
  - `goldenTicket.test.tsx`: default mock `v2` set to true; the safe line and brightness line are now asserted absent; the OFF half of the `raffleWinCopyV2` describe is deleted; the won-state aria-hidden svg floor drops 5 -> 4 (the shield icon left with the safe line).
  - `raffleWinFixes2.test.tsx`: mock `raffleWinCopyV2` false -> true.
  - `neonAuthScreens.test.tsx`: default mock `v2` true; the OFF test ("v2 OFF: old sub") is deleted; the keep-list test expects the ON sub "Type the 8 digit code we sent.".

## Skipped
- `src/components/MagicLinkConfirmation.tsx`, `src/pages/Auth.tsx`, `src/modules/raffle-win/**`, `src/lib/featureFlags.ts`, `scripts/flag-expiry.json`: outside the brief's scope (other PRs own them). The OFF branch in MagicLinkConfirmation still exists and is only reached by the flag-off path.

## Deleted test cases
- neonAuthScreens: "v2 OFF: old sub".
- goldenTicket: "v2 OFF: both present" (inside the raffleWinCopyV2 describe).

## Left / next steps
- Once the flag is removed from `src/lib/featureFlags.ts` (separate PR), the remaining raffle-win and auth copy OFF branches can go.

## Status at hand-off
- tsc run on f175699-based branch head: 0 errors in branch files.
- check:mojibake: clean. check-flag-expiry: passed. vitest home + onboarding: 658 passed.
- PR not opened: `gh pr` and `gh api` are refused for this worker. The orchestrator or owner must open it from this branch, using the body drafted in the transcript.
- Not verified: browser walk at 390x844 (none run). check-pr-phone-qa.mjs needs a real viewport walk and fails on a unit-test-only body, so this PR is not auto-merge eligible until that walk is done. No automerge-ok label was added.
- Not verified: real-data shape survey (no Supabase reads run; none needed for this flag-branch removal).
