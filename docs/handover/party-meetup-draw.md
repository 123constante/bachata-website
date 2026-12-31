# Handover: party meet-up screens (PARTIAL)

Branch `claude/party-meetup-draw`, PR #3966, ticket dt_f4233ac8d1a8. Brief: `docs/briefs/party-meetup-draw.md` on `brief/party-meetup-draw`.
tsc run on d8980ac4: 0 errors in branch files (`tsc -p tsconfig.app.json`; `tsc -p .` checks no files here).

## Done
- Contract copied from the brief (the admin branch cannot be read from here).
- `screens/meetup/`: the moved parts, `meetUpApi.ts` (reads, saves, drafts, order of answers), `meetHosts.tsx` (wiring, phone Back).
- Chat, week picker, poster card, quiet row, Tonight, join box, new route. 5 not 7, no Leave.
- 27 new tests; old tests updated.
- The prototype files were copied, not removed: the admin job still needs `AdminChatMeetup.tsx` and the emails.

## Blocked: files the brief does not list, so not touched
1. `src/components/catchallClientPaths.ts`: add `'/party-chat/stop-emails',`. Without it the email link answers HTTP 404 and `tests/catchallClientPaths.test.ts` is red.
2. `scripts/dancer-area-isolation-allowlist.json`: seams `src/pages/Tonight.tsx`, `src/components/tonight/JoinBox.tsx`, `src/components/tonight/useTonightMeet.ts`; doc prefixes `prototype/party-meetup/`, `docs/design/party-meetup-spec/`. If a reason is needed per seam, follow the entries near line 1061.
3. `src/components/tonight/dancerAppSeam.ts`: drop `leavePartyDate`, then delete it from `partyWeekApi.ts` (listed). Clears knip.
4. `src/components/tonight/MeetBoxes.tsx`: drop `onLeave={m.leave}`, then the `onLeave` prop in `JoinBox.tsx` and `leave: undefined` in `useTonightMeet.ts`.

## Left
1. PR #3966: set the title and body from `party-meetup-draw-pr-body.md`. Not done: `gh pr` is refused in this session and the task forbids `gh api`.
2. Browser walk with contract-shaped replies: compare every case except e-* and a-* with its png at 390x844, then check 320 wide. No screen has been looked at in a browser yet. Look first at the sheet over the site header, the fonts on Tonight, the space above the stop-emails page, and the chat staying at the newest message.
3. Tests: `PartyChatScreen` with a Where post in place of its message (also when it is on an earlier page), place and message drafts, joining from the week picker and Tonight with the card, past midnight.
4. e2e specs that assert Leave or 7: not searched properly yet.
5. Whole unit run (over 590 seconds here: split it) and every other CI job step.
   Before it was stopped, 5 tests in `tests/integrityCouldNotRun.test.ts` failed. Not looked into, and not compared with main.
   `check-pr-phone-qa` is red on the saved PR body on purpose: nothing has been walked. Fill it in after the walk.
6. The git hooks did not run here: git said they are not executable.
