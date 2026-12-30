# J3 website: give a free night to a friend (owner: "Build this", 2026-12-29)

Brief-version: 2
Branch: feat/raffle-give-friend (exists, holds the approved drawing; merge origin/main into it first). One PR.

## What main lacks
- A winner cannot pass a free night on, and a friend has no page to accept it. -- grep: raffle_give_accept_v1

## Files
- src/modules/raffle-win/
- src/modules/dancer-app/screens/home/
- src/pages/RaffleWin.tsx
- src/components/AnimatedRoutes.tsx
- src/components/catchallClientPaths.ts

Size: 15 files, 1400 lines

## The approved screens
prototype/raffle-friend/screens/GiveScreens.tsx is the spec: move those exact components into src/modules/raffle-win/ and give them real data (additions allowed, no restyling, no reworded text). prototype/raffle-friend/main.tsx shows which screen appears when. Do not edit other files under prototype/. KeepMeIn and Email are already live: leave them.

## Server contract (built in another job; do not write SQL; all jsonb, refusal = {ok:false,reason})
- raffle_give_link_make_v1(p_win_id) -> {ok, token}. Signed-in winner. Same link on repeat.
- raffle_give_link_cancel_v1(p_win_id) -> {ok}; reason already_taken.
- raffle_give_offer_v1(p_token) -> {state, from_first_name}; anon. state: open|used|cancelled|expired|own|has_win|none|not_found.
- raffle_give_accept_v1(p_token, p_phone default null) -> {ok, win_token}; signed in. reasons need_phone, bad_phone, used, cancelled, expired, own, has_win, none.
- raffle_my_wins_v1 and raffle_win_claim_link_v1 gain keys: can_give, give_token, given_to_first_name (plus the night date text when picked), gifted.
Until the server has these, the winner sees today's screens unchanged (missing can_give = no give button).

## Behaviour
- New route /raffle/gift/:token: FriendOffer (signed out shows the three steps). "Get my free night" signs in and returns to the same link, then accept; need_phone shows FriendNumber; typed number is never lost on an error. After ok, go to /raffle/win/<win_token> (existing pick, photo and profile flow). "No thanks" goes home.
- Dead states use GiveDead (not_found = "cancelled" wording).
- Winner: CantComeWithFriend inside the existing "I can't come" page; GiveSend; GiveWaiting above the ticket while give_token is set; GiveGone when given_to_first_name is set.
- Before a night is picked: "Give it to a friend" on the claim gate and the You won screen, and the text link on the pick screen, as drawn. A signed-out winner signs in first, then lands on GiveSend.
- Link: https://bachatacalendar.co.uk/raffle/gift/<token>. WhatsApp text: "I can't go to my free bachata night. It's yours if you want it:" followed by the link. "Copy the link" shows "Link copied".
- Hide "Give it to a friend" for a gifted win.

## Six situations (build and test each)
- Signed out: offer readable; action asks to sign in and returns to the same step.
- No signal: standard error, retry works, typed number kept.
- Reload or Back: state read from the server.
- Second save: same link; second accept goes to the friend's own win.
- Account type: any dancer.
- Off or not loaded: no switch; button hidden until the win loads.

## Rules
Follow CLAUDE.md. Look at 390x844, nothing spills sideways at 320. Run tests, tsc and the checks CI fails most before the last push. Do not merge or deploy.

## Prototype checklist
- [ ] GateWithFriend: "Claim my free night" signs in; "Give it to a friend" signs in then GiveSend.
- [ ] WonWithFriend: "Choose my night" goes to pick; "Can't go? Give it to a friend" to GiveSend.
- [ ] Pick screen: "Can't use it? Give it to a friend" to GiveSend.
- [ ] CantComeWithFriend: "Give it to a friend" to GiveSend; "Pick another event for me" and "Keep my event" behave as today.
- [ ] GiveSend: WhatsApp and Copy make the link; "Keep my night" goes back.
- [ ] GiveWaiting: "Send the link again"; "Cancel and keep my night".
- [ ] GiveGone: "Go to my dashboard".
- [ ] FriendOffer: "Get my free night"; "No thanks".
- [ ] FriendNumber: Continue accepts with the typed number.
- [ ] GiveDead (all kinds): "Go to the home page".

End the PR body with a tap table (button | destination | prototype/OLD). Any OLD row = not done.
