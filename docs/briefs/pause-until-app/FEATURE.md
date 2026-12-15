> WORKER, FIRST: write INVENTORY.md (every field, state and option from the admin app, the current Website and the public page, file:line cited, GAPs listed) BEFORE building; end it with a coverage count (cases covered / 31). Spec files: spec/*.json = exact CSS, sizes, text per screen (build from these, never from a description).

> Owner: "a weekly event that I have on my calendar has stopped running its event and will resume next month ... I do like option number 2. However, ... organizers also need this ability to pause the event until a certain date. It needs to be intuitive and easy. Click questions."
Research: plans/PROPOSAL-pause-until-date.md. Mockup (same link, v2): https://claude.ai/artifact/SWMpAshV7Uce2xm38kaEBR, files plans/pause-until-mockups/. Updated 2026-12-15 after critique (owner picked PRO; banner "Back on <date>" yes). NO code until owner says "build this".

## Journeys (31)
Organiser (phone app, Website repo):
1 Event page > Pause > quick pick > exact day shown > Pause until <day> > toast, card says Paused, back <day>.
2 Same > Pick a date > calendar (real nights only) > confirm. 3 Same > Not sure yet > paused, no date > 30 days later one email > pick date or Resume.
4 Pause refused (booked date) > Go to those dates > CANCEL-NIGHT (skip-date refuses booked) > back to Pause. 5 Back from picker leaves event live, nothing saved.
6 Day-before email > Keep (nothing) or Push back > quick picks > new date. 7 Paused card > Resume now > live at once, date cleared. 8 Paused card > Change the date.
9 Stale ?do=pause link on paused event > existing refusal text. 10 Two team members at once > version_conflict > EventConflict, picked date kept.
11 Contributor / view-only opens Pause > reason, no button. 12 Save error (network, refusal) > message, picked date kept, retry.
13 Auto-resume while event page open > screen shows live on next read. 27 Email link opened logged out on phone > sign in > returns to Keep / Push back.
Admin (editor-v2, this repo): 14 Status menu > Pause series > same picker in confirm dialog. 15 Admin pauses someone's series > same rules, no booking bypass.
16 Admin Publish-anyway / Archive / End on paused series > date cleared (trigger). 17 The 3 paused series today (Rogue Bachata Wednesday paused since 10 Nov) > no date, shown as before, can get a date later.
Visitor / dancer: 18 Link, Google, QR to paused event that has run > banner "Back on <day>". 19 Never ran > 404 unchanged. 20 Calendar/search/listings while paused > absent.
21 Ticket holder / going dancer of a night after back-on day > unaffected (CHECK on build: not read). 22 Back-on day passed, resume failed > banner "Check back later". 28 Tickets for nights after back-on day while paused: cannot be sold? (check; presales lost?).
System: 23 Job resumes series whose back-on arrived (London 06:00). 24 Already resumed/archived/ended by hand > does nothing (re-read status FOR UPDATE, same back_on). 25 Job down a day > next run catches up.
26 Day-before email once per series per date; Push back re-arms. 29 Push back at 05:59 vs job at 06:00 > lock + back_on compare. 30 Back-on set tomorrow after 18:00 > day-before time already passed. 31 Resume refused (publish_blocked) > stays paused, one email with reason.

## Data sources (opened, not assumed)
- `_cmd_series_set_lifecycle_p5` (baseline sql:5046): to paused = edit permission + course-length check only. To live = `_event_publish_blocking_reason_v1` + daily limit; NULL actor skips the limit. Version-checked. FIVE writers change paused status (set_lifecycle, restore_ended sql:4769, _moderate_entity, admin_set_series_lifecycle_v1 sql:43158, resume_run 20261121200531) > one trigger deletes the date row when a series leaves paused.
- `_occurrence_date_has_bookings_v1` (sql:12540): attendance, guest list, check-in; NOT paid ticket orders > MISMATCH, widen it (reuse buyer logic of `_night_reminder_recipients_v1`).
- `_cmd_series_skip_date_p5` refuses past + booked dates. Raw UPDATE would skip `_emit_cache_revalidation_v1` (sql:8606), audit, version bump > resume via the command.
- `event_series_p5.paused_on` ALREADY exists (Rogue = 2026-11-10). New table: series_id, back_on, day_before_sent_at, remind30_sent_at; reuse paused_on, no paused_at.
- Organiser series-read RPC (lifecycle_status, next_dates, upcoming_count): NOT YET READ; must add back_on. Organiser email sender (organiser-edit-digest): NOT YET READ.
- Public: `resolve_public_event_ref_v1` (paused + past date resolves, else 404); `buildEventPageModel` isPaused; EventPausedBanner.tsx; snapshot has no back_on today.
- Reuse for job: `_night_reminder_send_at_v1` (18:00 London), claim/sent-log (20270323080000), `topup_series_materialisation_horizon_v1` already includes paused series. Hourly pg_cron, acts only after London 06:00/18:00 (DST-safe).
- Prod 2026-12-15: live 78, ended 42, draft 7, paused 3, archived 662. A series can hold 53 coming dates (Coco Loco, Rogue).

## Grid. Column "many (over 100)": n/a for all rows, a series holds 53 coming dates at most and the picker shows 5 picks.
Screens: A Event actions, B Back on? picker, C Blocked, D Day-before email, E Public banner, F Admin dialog, G Paused card, H Resume-refused email, I 30-day reminder email.
| | empty | one | past | cancelled | loading | error | no access | slow phone |
| A | mocked | mocked | n/a: coming dates only | mocked | mocked | mocked | mocked | mocked |
| B | mocked | mocked | mocked | n/a: lists no dates | mocked | mocked | mocked | mocked |
| C | n/a: needs booked date | mocked | n/a: past not counted | mocked | mocked | mocked | n/a: permission first | mocked |
| D | mocked | mocked | mocked | n/a: series-level | n/a: email | mocked | mocked | n/a: email |
| E | mocked | mocked | mocked | n/a: series-level | mocked | mocked | n/a: public | mocked |
| F | mocked | mocked | mocked | mocked | mocked | mocked | mocked | n/a: admin desktop |
| G | mocked | mocked | mocked | n/a: series-level | mocked | mocked | mocked | mocked |
| H | mocked | mocked | n/a: email | n/a: series-level | n/a: email | n/a: email | mocked | n/a: email |
| I | mocked | mocked | n/a: email | n/a: series-level | n/a: email | n/a: email | mocked | n/a: email |
Mocked today (round 1): A-G main states. Still to draw: error, loading, slow, H, I, logged-out link.

## Silent decisions (defaults; all accepted by owner 2026-12-15 unless marked NEW)
1 Resume 06:00 London on back-on day; day-before email 18:00 London. 2 Block counts only booked dates BEFORE back-on; Not sure yet counts all coming dates; booked = attendance, guest list, check-in, paid ticket; cancelled ignored.
3 Resume refused: stays paused, one email with reason, no retry, card "Should have been back <day>". 4 Day-before email to every owner and manager, one each.
5 Back-on tomorrow or later, max 365 days; today/past shows "Pick a day after today". 6 Toast "Paused until Wed 23 Dec"; banner "Back on Wed 20 Jan"; no date keeps today's words.
7 Resume now, Publish-anyway, Archive, End clear the date; admin cannot skip block. 8 Push back: same quick picks, new date after the old one, unlimited.
9 Back goes one step up; event stays live until the final Pause tap; double tap sends once.
NEW 10 Quick picks land on the next real night on/after the count (1 month = Wed 20 Jan), day shown on each pick. NEW 11 Back-on set tomorrow after 18:00: send the day-before email at once (not skipped). NEW 12 Email link logged out: sign in then land on Keep / Push back. NEW 13 Presales for nights after back-on day: check on build, say so on the picker if sales stop.

## Stored data (owner approved 2026-12-15): new small table + trigger + `series.set_back_on` command + hourly job. Shape is my default; owner may veto.

## What can go wrong when saving (builder tests each)
version_conflict; no edit rights; series not live; date today/past/>365d; booked block; booking check fails (refuse, "Try again"); network drop; double tap; already paused; resume refused (publish_blocked); email send fails; no email address; date changed after email sent; job twice at once (claim before send); Push back at 05:59 vs 06:00 job.

## Done sentences
1 Pause asks "When is it back?" in organiser app and admin editor and shows the exact day before saving. 2 Pausing with a date hides the event from calendar/search; a page that has run shows "Back on <day>".
3 Pause is refused, nothing changed, naming the dates with a link, when a date before the return day has attendance, guest list, check-in or paid ticket.
4 By 06:00 London on the return day the series is live with no tap and the calendar shows its next date. 5 The day before at 18:00 each owner and manager gets one email; Push back moves the day and nothing resumes early.
6 If going live is refused the series stays paused and the organiser is told why once. 7 Resume now goes live at once, clears the date, job never resumes it again; any other leave-paused path clears the date too.
8 Not sure yet pauses with no date and sends one reminder after 30 days. 9 Typed or picked input is never lost on any error. 10 The 3 paused series today are unchanged and still resume by hand.
