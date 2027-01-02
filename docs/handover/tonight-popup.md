# Handover: Tonight page, dark join pop-up (dt_397a0fc87cc5, words fixed in dt_1ac8d4d29a46)

Branch `claude/tonight-onebox-draw`, PR #4044. Briefs on git: `BRIEF-tonight-popup.md` (`brief/tonight-popup`, the build) and `BRIEF-tonight-popup-words.md` (the words).

Done: the pop-up is built; every "we'll tell you" promise about a party chat opening now points at the bell.
Left: 1) paste the text below as the body of PR #4044 (`gh pr edit` is refused here); 2) add the Vercel preview URL; 3) the review bot's `review-passed` label; 4) one real signed-in join on a phone.

The `gate` check that failed on e48ed0a1a (run 53254926306) is not code and not the PR body: its log says "label review-passed is missing".

tsc run on e916bd7: 0 errors in branch files (run as `tsc -p tsconfig.app.json`; the only errors seen are missing generated `+types` under `app/`; `tsc -p .` checks nothing because the root tsconfig has `files: []`).

The PR body, ready to paste:

---

After "Join the chat" on Tonight, a dark pop-up asks "What are you up for tonight?" with round buttons, while the chat is not open yet. Built from the approved drawing.

## Words about the chat opening (owner, 2027-01-02)
No email or message is sent when a party chat opens. The only sign is the bell ("Party chat is open"), which is in the dancer app and dashboards, not on Tonight. Words only; no layout, logic or database change.
- Tonight (join card, pop-up): "When the chat opens, it shows in the bell in your dancer app." The pop-up adds "Then sort the plan there."
- App (poster card, quiet row, week picker, joined sheet): "Check the bell here. It shows when the chat opens." The picker's under-five line: "Check the bell here to see when it does."
- Also changed, not in the brief's list: the card at the top of Nights (`PartyChatCard.tsx`) promised "You'll get a notification." It now says "Check the bell here to see when it does."
- `meetHosts.tsx`'s "done" line shows only inside the app (on Tonight the sheet appears only once the chat is open), so it takes the app words.

**Isolation list.** The three moved files and the drawing's folder are added to `scripts/dancer-area-isolation-allowlist.json` (the same way as the meet-up card PR, #3966). That file is outside the brief's Files list, and its header asks for the same change in the interface doc on `arc/briefs-dancer-rebuild`, which is not done here.

## What changed
- `MeetRounds.tsx`, `MeetPopup.tsx`, `meetPopup.css` moved from the drawing, unchanged. The drawing now imports them from `src`.
- `meetHosts.tsx`: `TonightMeet` (the pop-up, or the cream sheet for the fifth) and `TonightAsk` (the button in the join card). They share `useCard` with the cream card.
- `MeetBoxes.tsx` keeps the night while the pop-up is up, and whether it may still open by itself. `Tonight.tsx` no longer draws the cream card under the boxes.
- App Home and app Nights are not edited; `meetUp.test.tsx` passes unchanged.
- Four tests under `screens/nights/__tests__` expected the old words and now expect the new ones.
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
5. Callers: `MeetUnder` is now used only by `PartyWeekPicker`. Checked. For the words: grepped `src` and `app` for every promise about a chat opening.
6. Typed words. Test: "a typed idea is kept when the save fails, also after a new visit".
7. n/a, no check is changed (only the isolation list above).

## Verified on real data
- Shapes surveyed: read-only counts on prod. 36 city-nights with joins, 33 of them under five; most joined 14; 3 picks in total (2 before, 1 after); no ideas, no "not sure yet", no removed picks yet. Those shapes are covered by made-up data in tests.
- Checks run: unit suite in four shards (50,445 passed) with the contract tests left out; 5 failures in `tests/integrityCouldNotRun.test.ts`, which fails the same 5 on a clean `main` here; one timing miss in this PR's own new test, since fixed and run 15 times under load; timing tests 64 passed; production build; the integrity job's steps, knip, isolation, mojibake and hook lint; 8 deliberate breaks, each turning the new tests red; browser walk.
- For the words change (e916bd7): nights, meet-up, Tonight and Home tests (954 passed), every test in four shards (17 failures, all in files this change does not touch: 12 live-database contract tests that cannot reach the database here, and 5 in `integrityCouldNotRun.test.ts` as on a clean `main`), tsc, knip, dancer-area isolation, mojibake.
- NOT verified: a real signed-in join on prod; the preview build; PR checks (this worker cannot read them); the live database contract tests. the e2e smoke suite (left to CI). Already red on a clean `main` here with the same findings: lint:architecture, check:images (strict), check:rpc-typing, check:wallclock-brand; check:p3-refusal-reasons cannot run here on either (exit 2).

## Phone QA
- Sizes checked: 390x844 and 320x640, no sideways spill, every pop-up button at least 44px high.
- Walked: on /tonight with made-up data: join, close with phone Back, reopen, Which party, pick, Done, reload; reload with nothing picked; idea with a failed save; chat opens while it is up, then Open the chat; no signal and Try again; fifth to join; signed out.
- New words: the join card, pop-up, poster card, quiet row, week picker, Nights card and joined sheet drawn one at a time with made-up data at 390 and 320 wide; no sideways spill.
- Not verified: a real phone. At 320x640 a long pop-up scrolls and the cross scrolls away with it, as drawn; the shade and phone Back still close it.

Time: about 44 minutes. Redos: 3 (one lint fix, two rounds of test timing).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiAPgJ6e967GLoJxoZm
https://claude.ai/code/session_01WoGkiEaF9U5i2zikYGDUon
