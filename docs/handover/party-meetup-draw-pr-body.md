**Do not merge before the admin release job** (it changes the opening number to 5 and removes leaving in the database). Unfinished: see `docs/handover/party-meetup-draw.md`.

PR title: `feat(party-meetup): say what you are up for, agree where to meet`

Joining a party chat now shows the meet-up card once. Dancers pick what they are up for, choose a party, add and agree on places, and see PLAN SET, all on the real reads and saves. New page `/party-chat/stop-emails?t=`. The chat opens at 5 on every changed screen, and nobody can leave. If `get_party_meetup_v1` is not in the database, no card is drawn.

Tests changed on purpose: every assertion on 7 or on Leave now asserts 5 and that no Leave exists. "Tap a day, no RPC" ignores the new card read.

Build rules
- 1: `meetUp.test.tsx` "double tap sends one pick", "a read sent before a save and answered after it is dropped"
- 2: n/a (nothing is merged, erased, copied, deleted or moved to another date)
- 3: `meetUp.test.tsx` "before the read answers"; `stopEmails.test.tsx` "no answer"
- 4: `meetUp.test.tsx` parseMeetup cases. Past midnight, far dates and more than 100 rows: no test yet
- 5: grep for 7 and Leave in the join, Nights, Home row and chat screens. `leavePartyDate` is now unused (knip)
- 6: `meetUp.test.tsx` "a typed idea survives a failed save and a remount". Place and message drafts: no test yet
- 7: n/a (no guard changed)

Different from the mockup
- PLAN SET sits right under its Where post: the contract gives no time for the plan.
- The caller shows by first name, not "You": the contract does not mark which face is the caller's.
- "Not sure yet" has a count worked out from the party option minus the listed parties, and no faces: the contract has neither.
- A hidden party reads "Your party is no longer listed": the contract does not send its name.
- Stop emails has a first screen with a button, as the contract asks.

| Check | Result |
|---|---|
| Meet-up and stop-emails tests | 27 of 27 pass |
| Tonight, Nights, chat and Home row tests | 525 of 526 pass; the 1 is `catchallClientPaths` |
| Whole unit run | not finished: stopped at 590 seconds, with 5 failures in `integrityCouldNotRun`, not looked into |
| check:mojibake | pass |
| check-knip | red: `leavePartyDate` unused in 2 places |
| check:dancer-area-isolation | red: seam list needs new entries |
| Other CI job steps | not run |

## Verified on real data
- Shapes surveyed: production, counts only: 35 nights with 1 to 11 joined, 4 chats, 1 open, at most 3 messages in a chat, 7 joins for later dates, 16 active cities. The meet-up functions are not in production yet.
- Checks run: contract-shaped replies in vitest, listed above.
- NOT verified: any real meet-up reply, save, face or email link.

## Phone QA
- Sizes checked: none in a browser yet, neither 390x844 nor 320 wide.
- Walked: nothing yet.
- Not verified: every mockup case against its png, sideways spill at 320, the phone Back button in a real browser.
