# FEATURE: raffle, after a win (job 2)

Owner: "All three in order ... job 2 after a win" (click 2026-12-24); picked all three fixes: "Cancelled night, Fair no-show, Can't come" (click 2026-12-24).
Picture: https://claude.ai/artifact/RZpcPNW1Bm2sZemUqPAase. Facts: plans/research/raffle-after-win-2026-12-24.md. "Build this" given 2026-12-24.
## Journeys
- W1 winner, night cancelled: email > /dashboard card "Choose another night" > pick screen > new ticket email.
- W2 winner opens dashboard with no email seen: same card.
- W3 winner gets day-before email > "I can't come" > page asks once (never acts on open: mail scanners) > pick again.
- W4 winner taps "I can't come" on the dashboard card > confirm > pick again.
- W5 winner signed out from a link: sign in, then lands on the same place. Back/reload: nothing typed to lose.
- W6 winner leaves without picking: card stays; reopened win has 60 new days, card and email say so.
- W7 old QR / old link: door says not valid; link shows the pick screen.
- O1 organiser opens past night > "Did <first name> come?" Yes / No; can change the answer.
- O2 organiser never answers: no block.
- A1 admin desk: existing mark attended / no-show / reopen still work; a manual no-show blocks.
- D1 door: scan unchanged.
## Data sources (read from prod definitions 2026-12-24) and build facts
- raffle_my_wins_v1: all the signed-in user's wins, newest first; runs the no-show sweep first. _raffle_v2_win_json: id, state, occurrence_id, qr_token (locked only), locked_at, link_expires_at, night. NO reason, NO link token.
- Home card (raffleWinModel.ts:57) reads only locked/attended. MISMATCH: pick-again card needs the reopened (contacted) win, the old night and why, and a signed-in way into the pick screen (today only by link token).
- raffle_win_claim_link_v1: link token; refuses expired/cancelled/other account; open_nights only when state = contacted. So reopen must reset link_expires_at (60 days).
- _raffle_v2_open_nights: London today to +60 days, night open, seats left, not already attended, series not already won, role fits. Can be empty: standard "no nights" screen.
- organiser_raffle_nights_v1 > _organiser_raffle_night_row: all dates of the series; roles admin/owner/manager edit, others view only; winner(s) only locked/attended, first names. MISMATCH: a swept no-show winner disappears; past night must return them.
- ticket_door_list_v3 (sold / came in): paid non-void tickets of the caller's team, max 501. Free raffle winner is not in "Sold": unchanged.
- Cancel: 10 ways cancel a night, so watch the night's status (trigger or sweep), not one command.
- raffle_sweep_no_shows_v1: locked + not scanned + night ended; no cancelled check. Gets: skip cancelled.
- _raffle_v4_blocked_pairs: locked, attended, no_show block; manual and swept no-show look the same: new stored mark.
- admin_raffle_win_reopen_v1: admin only; keeps "You're in" email status (must reset); zeroes reminder_count. raffle_win_release_v1: do not use (kills link).
- Cancel email and day-before email do not exist: new sender, sent marks, cron.
- Lock again runs every lock rule. Prod 2026-12-24: 16 locked winners with email; 29 no-shows, 0 scanned; 1 on a cancelled night (22 Dec).
## Grid
Columns "many over 100" and "slow phone": n/a for all rows (one winner's own cards, at most 10 winners a night; standard loading covers slow).
| screen | empty | one | many | past | cancelled | loading | error | no access |
|---|---|---|---|---|---|---|---|---|
| Dashboard card | n/a: no win, no card | mocked | n/a: one card per win as today | n/a: card goes after the night | mocked | n/a: as today | n/a: standard | n/a: signed out sees sign in |
| Pick screen | n/a: standard "no nights" | mocked | mocked | n/a: not listed | n/a: not listed | n/a: as today | n/a: as today | n/a: as today |
| "I can't come" confirm | n/a: needs a win | mocked | n/a: one win | mocked | mocked | n/a: standard | mocked | n/a: sign in first (also checked-in state mocked) |
| Organiser past night | n/a: no winner, as today | mocked | mocked | mocked | mocked | n/a: as today | n/a: standard, answer kept | mocked (view only); not your night: as today |
| Cancel email | n/a: no winner, no email | mocked | n/a: one each | n/a: not sent | mocked | n/a: email | n/a: retried | n/a: email |
| Day-before email | n/a: no winner, no email | mocked | n/a: one each | n/a: not sent | n/a: not sent | n/a: email | n/a: retried | n/a: email |
| New-ticket email | n/a: no win, no email | mocked | n/a: one each | n/a: not sent | n/a: cancel email instead | n/a: email | n/a: retried | n/a: email |
| Door scan | n/a: unchanged screen | n/a: unchanged | n/a: unchanged | n/a: unchanged | n/a: old QR says not valid, as today | n/a: unchanged | n/a: unchanged | n/a: unchanged |
## Silent decisions (S1-S4 owner clicked 2026-12-24; rest defaults)
- S1 (STORED DATA, owner click 2026-12-24) give back the 22 Dec win only; the other 29 old no-shows stay blocked. New rule applies to nights after release.
- S2 (MONEY) a reopened win never gets a paid WhatsApp reminder.
- S3 cancel email waits 1 hour and goes only if the night is still cancelled; un-cancel inside the hour keeps the win.
- S4 "I can't come" works until the night ends, not after a scan.
- S5 cancel found after the sweep (already no-show) is still given back.
- S6 reminder re-checks at send: still locked, not cancelled, series not paused, night is tomorrow (London). Locked on the day itself: no reminder.
- S7 paused series: no email, not treated as cancelled.
- S8 organiser sees first name only, can change Yes/No.
- S9 public winners wall stops counting a cancelled-night win.
- S10 no switch (not money or sign-in); undo = revert.
- S11 moved date: not in this job.
- S12-S16 accepted (owner click 2026-12-24 "Accept all").
- S12 "Choose another night" opens the pick list; the "You won!" screen is skipped.
- S13 view-only team member sees the question greyed, "View only: ask the owner."
- S14 too-late link: "That night has passed" / "You are already checked in", one button to dashboard.
- S15 no time in any email; fine print adds "stops working if you give the night back".
- S16 no night open to pick: card stays, pick screen shows today's "no nights" words; win stays safe.
## Done
1. Cancel a won night by any of the ways: winner can pick again and gets one email.
2. Cancel then un-cancel within an hour: no email, ticket unchanged.
3. A night ends with no scan and no organiser "No": winner can win there again.
4. Organiser "No" or "Yes" blocks (came = had the prize; existing one-win rule); only no answer frees. Changing the answer changes the record, not the block.
5. "I can't come" lets the winner pick again; old QR says not valid.
6. A re-picked night sends a new "You're in" email with a new QR.
7. Opening an email link changes nothing until a button is tapped.
8. A failed save shows a message and leaves the win as it was; no typed input is lost.
9. No paid message is sent by anything in this job.
10. No screen in this job takes typed input except the pick search; on any error the chosen night stays chosen.
## Critique 2026-12-24 (owner click: PRO)
- P1 Append-only win history table (win, night, reason, who, when). Card, emails and S2 read it. Choosing again never loses the old night.
- P2 One internal reopen function for cancel, can't-come, admin: locks the row, rechecks state (double tap, sweep race).
- P3 Store who marked a no-show. Check _raffle_prior_organiser_win_v1 and raffle_winners_wall_v1: both count no_show.
- P4 Queue emails (pattern: supabase/functions/date-moved-email). On re-pick clear email status, never restart the attempt number (Resend key raffle-you-are-in-{win}-{attempt}).
- P5 S2 needs its own stored mark: trigger _raffle_wins_end_at_trg_v1 sets reminder_count 0.
- P6 DB tests: cancel, un-cancel, sweep, organiser answer, re-pick in every order. Un-cancel after reopen: win stays open.
- Build: pick-again card reports itself to Home (one heading). Checklist self-check 2026-12-24: added Door row, new-ticket email row, signed-in way into pick, empty pick list.
## Critique 2, 2026-12-24 (owner click: PRO, "at start", "once")
- S4 REPLACED: "I can't come" closes when the night STARTS (owner click), not after a scan. Page opened later: "That night has passed".
- S17 one give-back per win (owner click); cancelled nights do not count. Used up: no "I can't come" button or email link.
- S2 wider: a reopened win gets NO paid WhatsApp: not the reminder, not the "win ended" one (raffle_expire_ended_wins_v1 sets reminder_count=2 pending). Same stored mark (P5) stops both.
- P7 email links are bound to their night: an old day-before link never gives back a newer night.
- P8 one queued email per (win, night, kind). raffle_email_claim_v1 stops at attempts<2: the second ticket email needs its own count.
- P9 organiser answer on an old night never touches a newer win; S5 give-back while another win is open there: keep the open one only (_raffle_has_other_open_win_v1).
- Organiser is not messaged on give-back and the past night screen is unchanged (default).
- Done 11: after the night starts, or after one give-back, "I can't come" changes nothing. Done 12: a returned win that expires sends no WhatsApp.
