# Handover: party meet-up screens

Branch `claude/party-meetup-draw`, PR #3966, ticket dt_ac4a7a2047de. Brief: `docs/briefs/party-meetup-draw-b2.md` on `brief/party-meetup-draw`.
tsc run on 08b82927: 0 errors in branch files (`tsc -p tsconfig.app.json`; `tsc -p .` checks no files here).

## Done
- The four blocked changes: known client path, isolation list, `leavePartyDate` and `onLeave` removed.
- Browser walk of all 32 cases: `docs/design/party-meetup-spec/INVENTORY.md`. What it found is fixed and listed in the PR body.
- Missing tests: `partyChatMeetup.test.tsx`, and joining with the card in `partyWeekPicker.test.tsx` and `tonightMeet.test.tsx`.
- No e2e spec asserted Leave or 7 for party chat.

## Left
1. **Set the PR title and body** from `party-meetup-draw-pr-body.md`. `gh pr` is refused in these sessions and the task forbids `gh api`.
2. **Do not merge before the admin release job** (it sets the opening number to 5 and removes leaving in the database).
3. Check one real reply once the meet-up functions are in production.
4. The prototype files are still here: the admin job needs `AdminChatMeetup.tsx` and the emails.

## Second round (ticket dt_68e3e80469e4, brief `party-meetup-fix-web`)
tsc run after merging main: 0 errors in branch files.
- Done: the six differing cases; INVENTORY.md says 32 of 32. `meetUpApi.ts` changed although the brief's file list omits it.
- Left: set the PR body from `party-meetup-draw-pr-body.md`; check the field names `unsure`, `my_party_name`, `plan_message_id` against the admin PR.
