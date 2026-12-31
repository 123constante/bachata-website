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

Second round (brief `party-meetup-fix-web`): the six cases that differed now match
- "Not sure yet" shows the server's count and faces (`unsure`).
- A removed party is named (`my_party_name`).
- PLAN SET is drawn under its own app post (`wheres[].plan_message_id`), and the post's plain text is not shown twice.
- Typing "Meet at the party" as your own idea only opens "Which party?" and saves nothing.
- Eight sharp faces were already drawn; there is now a test.
- A reply without the new fields renders as before.

**Outside the brief's file list:** `meetup/meetUpApi.ts` (reading the three new fields: its parser drops unknown fields, so nothing else could work) and `partychat/__tests__/partyChatMeetup.test.tsx` (where the post stands). The new fields come from the admin PR; their names and shapes here are taken from the brief and have not been checked against it.

Known limit: if the card is read before the chat has received the plan message, PLAN SET appears with the next message check (or, when there are earlier pages, sits above the loaded messages until then).

One test changed: `meetUp.test.tsx` "Which party?" now waits 50 ms after Back. It failed 1 run in 4 without this round's code, because it tapped again before the Back history step had finished. No assertion changed.

Build rules
- 1: `meetUp.test.tsx` "a double tap sends one pick", "a read sent before a save and answered after it is dropped"
- 2: n/a (nothing is merged, erased, copied, deleted or moved to another date)
- 3: `meetUp.test.tsx` "before the read answers", "no answer"; `stopEmails.test.tsx` "no answer"
- 4: `meetUp.test.tsx` parseMeetup cases and "an old reply has none of them"; `partyChatMeetup.test.tsx` "past midnight". More than 100 rows: no test, the card lists are not paged
- 5: callers of `parseMeetup`, `MeetPlanPost` and the posts list are all in `meetHosts.tsx` / `meetUpApi.ts`; `PartyChatScreen` places the new post unchanged
- 6: `meetUp.test.tsx` "a typed idea survives"; `partyChatMeetup.test.tsx` "a half-typed place and message survive"
- 7: n/a (no guard logic changed)

Different from the mockup (32 of 32 cases match, `docs/design/party-meetup-spec/INVENTORY.md`)
- The caller shows by first name, not "You": the contract does not mark which face is the caller's.
- Stop emails has a first screen with a button, as the contract asks.

| CI job step (run in this sandbox, after merging main) | Result |
|---|---|
| Unit tests, 6 parts | parts 1, 2, 6 pass. 12 live-database contract tests and 5 `integrityCouldNotRun` fail (no database here; the 5 also fail on main). 1 `nearby.test` failed once under load and passes alone (35 of 35) |
| typecheck, tsc | pass |
| knip, dancer-area isolation, mojibake, integrity, check:images | pass |
| lint chain | 32 links pass; onboarding-write-doors, no-social-word, lint:architecture, rpc-typing, years-dancing (and self-test), wallclock-brand, journey-grid are red, the same list as on main. eslint skipped by the chain |
| Production build, chunk cycles | pass |
| bundle budget, lazy-route-css, first-load requests | fail here, as on main in the first round; not re-run on main |
| e2e smoke, lighthouse, SEO, checks on GitHub, Vercel preview | not run or not seen |

## Verified on real data
- Shapes surveyed: production, counts only, from the first round and not repeated: 35 nights with 1 to 11 joined, 4 chats, 1 open, at most 3 messages in a chat, 7 joins for later dates, 16 active cities. The meet-up functions were not in production then.
- Checks run: fake replies shaped as the brief says, in vitest and in a local browser.
- NOT verified: any real meet-up reply, including the three new fields; any real save, face or email link.

## Phone QA
- Sizes checked: 390x844 for all 32 cases against their pngs (26 in the first round, 6 in this one), and 320 wide for all 32 with no sideways spill.
- Walked: first round: join, card, Which party, phone Back, Not now, double tap, failed save, late card, Pick tonight strip, stop emails, long words. This round: wp-none, wp-one, wp-many, wp-hidden, p-one, p-many, p-closed in the chat screen.
- Not verified: a real phone, the green online dots, the Vercel preview.
