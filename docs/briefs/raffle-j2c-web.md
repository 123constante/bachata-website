# Brief: J2c website: raffle dead code out, Keep me in reload fix
Brief-version: 2
Branch: claude/raffle-j2c-web
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 15 files, 700 lines (hand-edited lines only; whole-file deletions are extra and not counted)
Design: removal and one reused state; no new design. The reload fix shows the existing 'Keep me in' done state.

## Goal
Delete raffle code that never runs now raffle v2 is on for everyone, and fix a dead end on the winner link.

## What main lacks
- extends: reloading a winner link after Keep me in shows This link cannot be used -- src/pages/RaffleWin.tsx
- extends: old raffle page code never runs with raffle v2 on -- src/pages/Raffles.tsx

## Files
- src/pages/RaffleWin.tsx and its tests
- src/pages/Raffles.tsx, src/modules/event-page/bento/ (BentoPage.tsx, the RaffleBlock and RaffleEntryDialog files under blocks and modals, with their tests)
- src/components/raffles/, src/hooks/ (useOpenRaffles, useEventRaffleConfig), and committed raffle or guest-list strays under .tmp/

## What to build
1. P861. RaffleWin.tsx asks raffle_win_keep_in_state_v1 first and treats any answer other than ended+paused as a normal link. After a tap the answer is ok, ended, not paused, so the claim path runs on a cancelled win and says the link cannot be used. Show the same done state as right after the tap. Check the words are also true for an old ended win that was never paused (same answer shape); if they are not, stop and report the wording needed. Add a test for reload.
2. Delete: RaffleBlockLegacy (RaffleBlock.tsx); the old raffles page (RafflesLegacy, OpenRafflesGrid, RaffleHero, RaffleInfoBands, HowItWorks, JackpotCounter, OrganiserCTA, useOpenRaffles; pages/Raffles.tsx switches near line 50); useEventRaffleConfig (BentoPage passes null when v2 is on); the old entry path in RaffleEntryDialog that calls submit_raffle_entry. Also the flag branches that only served these. Check raffleWaVerify.ts callers before touching it.
3. Re-check every item against origin/main before deleting: delete only what has no live caller or importer. Keep anything you cannot prove dead and name it in the PR. Tests of deleted code go; tests of live code stay green. No stored data, table or database function is dropped.

Order: the fix, cuts and migration first; dead-code deletion last. If you cannot finish, push what is safe and list the rest in the PR.

## Do NOT touch
Other raffle screens' behaviour and words, EventCalendar and calendar files, src/components/ui/dialog.tsx, supabase/**, workflows, scripts/**, .env*.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: the reload fix works by link token alone; test it signed out and signed in.
- No signal: state read fails, page behaves as today; do not show the done state on a failed read.
- Reload or Back: this is the fix; reload after Keep me in shows the done state.
- Second save: a second tap stays 'already in', no error.
- Account type: any holder of the link; no change.
- Off or not loaded: v2 is the only path left; the loading state must not flash old page parts.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
