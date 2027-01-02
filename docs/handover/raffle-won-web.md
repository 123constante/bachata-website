# Handover: raffle-won-web (dt_bf84b453fd3d)

Branch `claude/raffle-won-draw`, PR #4037, code commit 8898318. Brief: `docs/briefs/raffle-won-web.md` on `brief/raffle-won-web`.

Done: the build, tests, browser walk. tsc run on 8898318 (`npm run typecheck`): 0 errors in branch files.
Left: the two "Do not merge yet" items below, and pasting the text below into the PR description.
It could not be set from the worker: `gh pr edit` is refused there and the brief forbids `gh api`.
Preview URL: see the Vercel comment on the PR.

Everything under the line is the PR description, ready to paste.

---

## Summary
An old raffle winner link whose owner has a newer win now says so, instead of a dead or keep-in screen.
- `newer_win`: "You have a new free night"; **Pick your night** opens `/raffle/win/<newer_token>?again=1`.
- `newer_win_kept`: "No nights open right now"; **Check again** asks the server again.
- The page is keyed by token. `NewerWinScreen.tsx` is the drawing's file, moved unchanged.

**Do not merge yet**
1. `check:dancer-area-isolation` is red: the unchanged screen imports `loadGigPosterFonts` from dancer-app. Every sibling raffle screen is listed as a seam; this one needs the same line in `scripts/dancer-area-isolation-allowlist.json` under `seams`: `"src/modules/raffle-win/screens/NewerWinScreen.tsx",`. The brief forbids `scripts/**`, so it was not added. Owner's call.
2. Server part ships first: on 2027-01-02 the live `raffle_win_claim_link_v1` and `raffle_win_keep_in_state_v1` do not yet reply `newer_win`. Until they do, this change shows nothing new.

Decisions: a failed keep-in-state call still goes on to the claim call (existing tests require it); a failed claim shows the error screen with Retry. A `newer_win` with no token shows the same error screen.

`prototype/raffle-won/main.tsx` still imports the screen from its old path, so the drawing no longer builds (the file is outside the brief's list).

| Button | Destination | Prototype/OLD |
|---|---|---|
| Pick your night | `/raffle/win/<newer_token>?again=1` | prototype |
| Check again | asks the server again, same link | prototype |
| Retry (error) | claims again; for a missing token, asks both again | existing error screen |

Checklist: gold star, heading and line: done. Pick your night: done. Moon, heading and line: done. Check again: done.

Six situations: signed out (sign-in gate first) tested; no signal tested; Reload/Back walked; second save n/a; other account: the server's answer is trusted, no reply means today's screens; off/not loaded: existing loader.

Build rules: 1 n/a (no save). 2 n/a. 3 `claim throws/errors: error screen with Retry`. 4 `new, from the ...`, `kept, from ...`, `newer_win with no token`. 5 both callers of the two functions are in RaffleWin.tsx (claim, re-read gift, reload after profile, keep-in state), all handled. 6 n/a. 7 n/a (no guard changed).

## CI steps run locally
| Step | Result |
|---|---|
| unit tests (full) | 1939 files pass, 5 fail: 4 live-database contract files (no live database from this sandbox) and `integrityCouldNotRun` (same 5 failures on `main`) |
| raffle tests | pass; the 11 new ones all fail on the old page |
| typecheck (`npm run typecheck`) | 0 errors |
| knip, mojibake, integrity | pass |
| dancer-area isolation | **FAIL, from this PR** (above) |
| lint:architecture, images, rpc-typing, wallclock, no-social-word, years-dancing, journey-grid | fail the same way on `main` |

## Verified on real data
- Shapes surveyed: live wins by state/ended note/given, counts only: contacted 190, locked 33, cancelled 57 (16 ended), no_show 29, released 18, attended 4; live definitions of both functions read.
- Checks run: table tests for both replies from both functions, failed calls, missing token, signed out, second link in one tab; browser walk at 320, 390x844 and 1280 against a mocked server.
- NOT verified: any real newer_win reply (server not shipped); the Vercel preview; a real phone.

## Phone QA
- Sizes checked: 390x844, 320x700, 1280x800
- Walked: new, kept, error and signed-out screens; Pick your night, Back and reload. No sideways spill.
- Not verified: a real phone; the preview deployment.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiCvUWNGiP5juk6MqeN
