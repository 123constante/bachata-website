# Brief: party meet-up screens: finish PR #3966
Brief-version: 2
Branch: claude/party-meetup-draw
Fix-of: #3966
Lane: careful, Opus. Repo 123constante/bachata-website. Same PR.
Size: 15 files, 500 lines
Design: https://claude.ai/artifact/TLR22Cau41juTSRQqLkvpy (frozen). Spec files: docs/design/party-meetup-spec/mockup/ (png + json).

## Inventory first
Before editing, list in INVENTORY.md (docs/design/party-meetup-spec/INVENTORY.md) every mockup case except e-* and a-* and, after the walk, the coverage count "N of M match".

## Goal
The first worker built the screens but stopped. Finish them. Read docs/handover/party-meetup-draw.md and party-meetup-draw-pr-body.md on the branch first.

## What main lacks
- the branch's new email link path is not a known client path -- grep: party-chat/stop-emails

## Files
- src/components/catchallClientPaths.ts
- scripts/dancer-area-isolation-allowlist.json
- src/components/tonight/dancerAppSeam.ts
- src/modules/dancer-app/screens/nights/partyWeekApi.ts
- src/components/tonight/MeetBoxes.tsx
- src/components/tonight/JoinBox.tsx
- src/components/tonight/useTonightMeet.ts

Also allowed: files under src/modules/dancer-app/screens/meetup/ and partychat/, tests, e2e specs, INVENTORY.md and the handover docs.

## What to build
1. The four blocked changes in the handover (allowed now).
2. Browser walk with contract-shaped replies: every case in the inventory against its png at 390x844, then 320 wide with nothing spilling sideways. Fix every visible difference. Look first at the sheet over the site header, fonts on Tonight, space above the stop-emails page, chat staying at the newest message. Never add a test page that reaches the live site.
3. Add the missing tests in the handover (Where post replaces its message, also on an earlier page; place and message drafts; join from week picker and Tonight; past midnight) and fix e2e specs that still assert Leave or 7.
4. Run the whole unit run in parts and every other CI job step that applies; compare any odd failure (integrityCouldNotRun) with origin/main.
5. Set the PR title and body from party-meetup-draw-pr-body.md, updated with walk results. If `gh pr edit` is refused, commit the updated body file and say so in your last message. Never run `gh api`.

## Do NOT touch
Calendar density-exempt files, src/components/ui/dialog.tsx, supabase/**, workflows, .env*.

## Six situations
- Signed out: counts only; join keeps the tap through sign-in; stop-emails works signed out
- No signal: typed idea, place, message kept; standard error
- Reload or Back: picks come back from server; Back closes the card
- Second save: double tap sends one call
- Account type: no profile says finish your profile; removed or banned reads as not joined
- Off or not loaded: paused message; loading before the read; missing read function leaves screens unchanged

## Done when
PR CI green (the review-label gate excepted), inventory shows every case matched or names the difference, last commit subject ends with the [worker-done ...] marker. Push early once, then the final push.
