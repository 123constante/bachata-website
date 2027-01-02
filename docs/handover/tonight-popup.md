# Handover: Tonight page, dark join pop-up (dt_397a0fc87cc5)

Branch `claude/tonight-onebox-draw`. Brief: `docs/briefs/BRIEF-tonight-popup.md` on `brief/tonight-popup` (blob 3b61dd0c).

Done: everything in the brief is built, tested and walked.
Left: 1) the owner decision on "We'll tell you." (first section below); 2) paste the text below as the body of PR #4044 (`gh pr edit` is refused here with 403, and the ticket forbids `gh api`); 3) add the Vercel preview URL; 4) one real signed-in join on a phone.

tsc run on 7dd252c: 0 errors in branch files (run as `tsc -p tsconfig.app.json`; `tsc -p .` checks nothing in this repo because the root tsconfig has `files: []`).

The PR body, ready to paste:

---

After "Join the chat" on Tonight, a dark pop-up asks "What are you up for tonight?" with round buttons, while the chat is not open yet. Built from the approved drawing.

## Needs a decision
**Nothing sends a message when the chat opens.** The box says "We'll tell you." (and the join card already says "We'll tell you when it opens."). Words left as drawn, as the brief asks.
- On prod, `party_chat_on_open` says "Opening sends no email and posts no welcome". No database function adds to `party_chat_open_notices` any more; the last row is from 2026-12-31. The 5-minute job `party-chat-open-email-5m` still runs, with nothing to send for an opening.
- The only sign is the bell, which shows "Party chat is open" when the person is back on the site (`src/modules/dancer-app/shell/bellAlerts.ts:92`). That is not a message.
- A "Where?" email is queued only when three people in an open chat share a pick (`_party_meetup_email_queue_v1`).

**Isolation list.** The three moved files and the drawing's folder are added to `scripts/dancer-area-isolation-allowlist.json` (the same way as the meet-up card PR, #3966). That file is outside the brief's Files list, and its header asks for the same change in the interface doc on `arc/briefs-dancer-rebuild`, which is not done here.

## What changed
- `MeetRounds.tsx`, `MeetPopup.tsx`, `meetPopup.css` moved from the drawing, unchanged. The drawing now imports them from `src`.
- `meetHosts.tsx`: `TonightMeet` (the pop-up, or the cream sheet for the fifth) and `TonightAsk` (the button in the join card). They share `useCard` with the cream card.
- `MeetBoxes.tsx` keeps the night while the pop-up is up, and whether it may still open by itself. `Tonight.tsx` no longer draws the cream card under the boxes.
- App Home and app Nights are not edited; `meetUp.test.tsx` passes unchanged.
- `tonightMeet.test.tsx`: one test expected the cream sheet after an under-5 join. The brief replaces that with the dark pop-up, so it now expects the pop-up.

## The critic's five rules
1. Right. `chatId` null gives the dark pop-up, a chat id gives the cream sheet, and closing clears "just joined".
2. Right. The night is kept in `MeetBoxes` while the pop-up is up. Nothing polls: the page reads again when the person comes back to the tab, at most every 30 seconds.
3. Right. `?see=who` and any opened panel stop it opening by itself for that visit.
4. Right. The shared state is returned from `useCard`; nothing is copied.
5. Right. A removed party counts as not picked, and "Which party?" says it is no longer listed.

None was wrong.

## Six situations
- Signed out: no pop-up and no extra read; the join button as today.
- No signal: one line and "Try again"; a typed idea is kept.
- Reload or Back: Back closes it (from "Which party?" it goes one step back); a reload opens it again only if nothing is picked.
- Second save: a picked option cannot be tapped; a double tap sends one save.
- Account type: any signed-in dancer who joined; switched off or removed shows the live message.
- Off or not loaded: no switch; three empty rounds while loading. Without the meet-up in the database, nothing shows.

## Build rules
1. Saves: the save line in `meetUpApi.ts` is not changed. Test: "a second tap sends nothing" (first save held open, tapped again).
2. n/a, nothing is merged, erased or moved.
3. Loading, error, offline. Tests: "before the read answers", "under five with no signal".
4. Data shapes. Test: the table in "opening by itself on a later visit" (13 shapes, plus missing and failed).
5. Callers: `MeetUnder` is now used only by `PartyWeekPicker`. Checked.
6. Typed words. Test: "a typed idea is kept when the save fails, also after a new visit".
7. n/a, no check is changed (only the isolation list above).

## Verified on real data
- Shapes surveyed: read-only counts on prod. 36 city-nights with joins, 33 of them under five; most joined 14; 3 picks in total (2 before, 1 after); no ideas, no "not sure yet", no removed picks yet. Those shapes are covered by made-up data in tests.
- Checks run: unit suite in four shards (50,445 passed) with the contract tests left out; 5 failures in `tests/integrityCouldNotRun.test.ts`, which fails the same 5 on a clean `main` here; one timing miss in this PR's own new test, since fixed and run 15 times under load; timing tests 64 passed; production build; the integrity job's steps, knip, isolation, mojibake and hook lint; 8 deliberate breaks, each turning the new tests red; browser walk.
- NOT verified: a real signed-in join on prod; the preview build; PR checks (this worker cannot read them); the live database contract tests. the e2e smoke suite (left to CI). Already red on a clean `main` here with the same findings: lint:architecture, check:images (strict), check:rpc-typing, check:wallclock-brand; check:p3-refusal-reasons cannot run here on either (exit 2).

## Phone QA
- Sizes checked: 390x844 and 320x640, no sideways spill, every pop-up button at least 44px high.
- Walked: on /tonight with made-up data: join, close with phone Back, reopen, Which party, pick, Done, reload; reload with nothing picked; idea with a failed save; chat opens while it is up, then Open the chat; no signal and Try again; fifth to join; signed out.
- Not verified: a real phone. At 320x640 a long pop-up scrolls and the cross scrolls away with it, as drawn; the shade and phone Back still close it.

Time: about 44 minutes. Redos: 3 (one lint fix, two rounds of test timing).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiAPgJ6e967GLoJxoZm
