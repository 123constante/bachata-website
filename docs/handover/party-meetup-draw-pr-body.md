PR title: `feat(party-meetup): say what you are up for, agree where to meet`

**Do not merge before the admin release job** (it changes the opening number to 5 and removes leaving in the database).

Joining a party chat now shows the meet-up card once. Dancers pick what they are up for, choose a party, add and agree on places, and see PLAN SET, all on the real reads and saves. New page `/party-chat/stop-emails?t=`. The chat opens at 5 on every changed screen, and nobody can leave. If `get_party_meetup_v1` is not in the database, no card is drawn.

Fixed in the browser walk
- Stop emails showed a "Parties > Tonight" breadcrumb.
- On Home, "The chat opens at 5" was drawn in another screen's serif font.
- "Where?" posts were 4px too wide in the chat.
- At 320 wide, "See all" and "+104" in the chat were cut off.
- Faces now use the shared avatar, so a broken photo falls back to a letter.
- "Show earlier messages" could go missing when a chat opened (also on main). A "Where?" post on an earlier page then vanished too.

Tests changed on purpose: every assertion on 7 or on Leave now asserts 5 and that no Leave exists. "Tap a day, no RPC" ignores the new card read. No e2e spec asserted either.

Build rules
- 1: `meetUp.test.tsx` "a double tap sends one pick", "a read sent before a save and answered after it is dropped"
- 2: n/a (nothing is merged, erased, copied, deleted or moved to another date)
- 3: `meetUp.test.tsx` "before the read answers", "no answer"; `stopEmails.test.tsx` "no answer"
- 4: `meetUp.test.tsx` parseMeetup cases; `partyChatMeetup.test.tsx` "past midnight". More than 100 rows: no test, the card lists are not paged
- 5: grep for 7, Leave and `leavePartyDate` in the join, Nights, Home row, chat and e2e files
- 6: `meetUp.test.tsx` "a typed idea survives"; `partyChatMeetup.test.tsx` "a half-typed place and message survive"
- 7: n/a (no guard logic changed; the isolation allow-list gained this feature's files)

Different from the mockup (26 of 32 cases match, list in `docs/design/party-meetup-spec/INVENTORY.md`)
- PLAN SET sits right under its Where post: the contract gives no time for the plan.
- The caller shows by first name, not "You": the contract does not mark which face is the caller's.
- "Not sure yet" has a count worked out from the party option minus the listed parties, and no faces: the contract has neither.
- A hidden party reads "Your party is no longer listed": the contract does not send its name.
- Stop emails has a first screen with a button, as the contract asks.

| Check | Result |
|---|---|
| Whole unit run, in 3 parts | 49,454 pass, 20 fail, before the last two small commits. 12 are contract tests that need the live database, 5 are `integrityCouldNotRun`, the same 5 as on main. 2 (`signupFixes`, `meetUp` "Which party?") failed once under load and pass 3 of 3 alone. 1 (`journeyGuards`, faces must use the shared avatar) was real and is fixed. After that fix: meet-up, chat, Nights, Tonight, journeyGuards and `tests/client` all pass (3,025) |
| tsc, knip, dancer-area isolation, mojibake, hook lint, legacy checks, image widths, BOM | pass |
| journey-grid, onboarding-write-doors, no-social-word, years-dancing-formatter (and self-test), rpc-typing, lint:architecture | red here and on main, same findings |
| Production build, chunk cycles | pass |
| bundle budget, lazy-route-css, first-load-requests | red here and on main, same findings |
| check:images (strict) | red here and on main; nothing listed is from this PR |
| wallclock-brand, p3-refusal-reasons, doc-weight | cannot run in this sandbox, on main either |
| lighthouse, e2e smoke, SEO, CI on GitHub | not run or not seen here |

## Verified on real data
- Shapes surveyed: production, counts only (first session on this PR, not repeated): 35 nights with 1 to 11 joined, 4 chats, 1 open, at most 3 messages in a chat, 7 joins for later dates, 16 active cities. The meet-up functions were not in production then.
- Checks run: contract-shaped replies in vitest and in a local browser, listed above and below.
- NOT verified: any real meet-up reply, save, face or email link.

## Phone QA
- Sizes checked: 390x844 for all 32 cases against their pngs, and 320 wide for all 32 with no sideways spill.
- Walked: join, card, Which party, phone Back through each step, Not now, double tap (one call), failed save (typed words stay), late card (chat stays at the newest message), Pick tonight strip, stop emails (nothing sent on open, one call on a double tap), long unbroken words at 320.
- Not verified: a real phone, the green online dots, the Vercel preview.
