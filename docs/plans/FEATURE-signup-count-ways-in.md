"Keep the ways in, merge the shared steps behind them" -- stage 1 of 4: count every way in (plan agreed in GRILL-signup-routes.md, 2027-01-01). Stages 2-4: one basics step, roles, remove old screens.

## What is built
1. At the moment a sign-in code is asked for, the site sends a short "door" name with it (`signInWithOtp options.data.signup_door`). Supabase keeps it on the account when the account is new.
2. The daily email gets one table: new sign-ups by door, and how many finished.
3. The email's "finished" count moves to all required answers: `profile_missing_v2` minus nationality. The four-field count stays beside it.
4. WHERE THEY STOP (owner 2027-01-01: "keep a track of where people get up to"). For each unfinished CONFIRMED account: "first answer still missing" in sign-up order (name, city, lead/follow, photo, start year, partner, WhatsApp), with "nothing answered" as its own line and ticket buyers split out. Apart from the totals: "asked for a code, never typed it", last 7 days only (older unconfirmed accounts are purged nightly). No new tracking.
5. One typed door list and one shared helper for the four places that create accounts: useEmailCodeSignIn, TicketPickerB1, admin-organisers joinApi, EmailCodeProof.
6. SCREEN BY SCREEN (owner click 2027-01-01 "All screens"): the email also shows every sign-up question screen, shown vs got past, all ways in together, from `auth_funnel_daily` (v3_*, q_*, photo_*). Visits, not people. Nothing new is stored. The builder checks which flows the counters cover (teacher journey not verified).
No screen changes. No change to who is locked or listed (that is stage 2).

## Why not today's record
`signup_sources` keeps the first PAGE seen, not the door. Ticket buyers show as "event", /teach and /add-events as "other", claim links as "unclaimed" with no path.

## Doors (one name each; the builder greps every `signInWithOtp` and every `surface=` on origin/main)
auth_page, popup_going, popup_fest, popup_level, popup_meet, popup_partner, popup_who, my_tickets, ticket_buy, ticket_link (today TicketLinkPage reuses door_invite: give it its own), door_invite, ambassador_link, class_invite, teacher_claim, claim_anyone, teacher_link_claim, teach, organiser_invite, organiser_claim, organiser_setup, organiser_public_claim.

## Journeys
- New dancer asks for a code and never types it: counted apart, last 7 days, not in totals.
- New dancer asks for a code, types it: account carries the door.
- New dancer taps the emailed link on another device: door is already on the account, kept.
- Asks for a code at one door, gives up, signs up later at another: the FIRST door stays.
- Existing person signs in anywhere: nothing changes, not counted (not a new sign-up).
- Ticket buyer: ticket_buy. Logged-out visitor who only browses, guest list or raffle entry: no account, not counted.
- Admin-made or invited accounts: already left out of the email's sign-up count.
- Accounts from before release: "before counting". Any unknown or hand-edited value: "other".
- Owner: reads the morning email. Nothing to tap.

## Data sources (read on origin/main)
- `scripts/owner-digest.sql` 'signups': confirmed-email accounts, last 4 weeks, minus test-like emails, invited, admin-invite, joined second sign-ins. Gets the door from `auth.users.raw_user_meta_data`.
- `unconfirmed-account-purge` (nightly 03:40) erases never-confirmed, untouched accounts older than 7 days.
- Every account starts as an empty stub profile, so "name missing" includes people never asked.
- `_dancer_strength_v1(pid)->'missing'`: today's four-field "finished" (keys first_name, city, role, photo).
- `profile_missing_v2(pid)`: photo, first_name, city, dance_role, nationality, start_year, partner, whatsapp (teacher/DJ/organiser only). No profile row = not finished.
- `scripts/owner-digest.mjs`: publishes digest.json; a cloud routine writes the email from it.

## Grid
Columns struck for all rows (no screen): loading, slow phone, no access, cancelled.
| | empty | one | many | past | error |
|---|---|---|---|---|---|
| Email table by door | mocked: "No new sign-ups" | mocked | mocked: top 8, rest "other" | mocked: before release = "before counting" | mocked: email says NOT CHECKED (as today) |
| Door sent with code | n/a: always has a name | mocked | n/a: one per account | n/a: new accounts only | mocked: sending the code fails as today, email typed is kept |

## Silent decisions
- The list says what is still missing today, never "the screen they left"; flows with another order (teacher journey) read the same way.
- Not counted: people who leave before typing an email (only a total of sign-in page views exists).
- The door is a label only: no page address, no token, no personal data. It goes with the account and is deleted with it.
- A person can edit their own label; it only affects our counts, never access.
- Email window: this week and the last three, same as today's numbers.
- A door with no sign-ups is not listed.
- No historic backfill.
- A script test fails if a new `signInWithOtp` call has no door.

## Done
1. A new account made at each door carries that door's name (checked on the test organiser flows and a ticket buy up to the code).
2. A person who already has an account keeps their label unchanged after signing in at another door.
3. The emailed link opened on a second device keeps the door.
4. Typed email and code are never lost on any error; sign-in works exactly as before.
5. The email shows, per door: new sign-ups, finished (all required), finished (four basics).
6. Door counts add up to the total sign-up count in the same email.
7. A hand-edited long or odd label shows as "other" and breaks nothing.
8. Each unfinished confirmed account appears in exactly one "first missing" line; lines plus finished add up to new sign-ups.

## Must prove at build
- A new, never-confirmed account carries the label before the code is typed.
- Supabase ignores `data` for an email that already has an account (done 2), and keeps it across the emailed link (done 3).
- Nothing else reads or overwrites `raw_user_meta_data` in a way that drops the key.

## Baseline
Run the weekly query under both meanings of finished before release.

## Critique (2027-01-01, opus critic, verified) -- verdict: smaller; folded into the plan above; owner has not said "build this"
- "Never typed the code" cannot sit in the totals: email counts confirmed accounts only (owner-digest.sql), and `unconfirmed-account-purge` erases untouched unconfirmed ones after 7 days. Show it apart, last 7 days.
- "First answer still missing" is not "where they stopped" (every account starts as an empty stub; buyers are asked only after paying). Name it so; separate "nothing answered"; split ticket buyers.
- Four account-creating send points: useEmailCodeSignIn, TicketPickerB1, admin-organisers joinApi, EmailCodeProof. TicketLinkPage reuses surface door_invite: give it ticket_link.
- Reuse the digest 'signups' block (stop states, buyer split). One typed door list + one helper. Check rows sum to total.
